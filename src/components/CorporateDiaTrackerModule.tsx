import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  MapPin,
  Plus,
  Printer,
  Radio,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { IspProfile, OpticalSplitter, PopStation } from '../types';

export type CorporateDiaStage =
  | 'Feasibility Check'
  | 'Quotation Sent'
  | 'Fiber Laying'
  | 'Active';

export type PublicIpBlockOption = '/30' | '/29' | '/28' | '/27';

export interface CorporateDiaLead {
  id: string;
  leadCode: string;
  companyName: string;
  contactPerson: string;
  addressGps: string;
  nearestPopTj: string;
  fiberDropMeters: number;
  bandwidthMbps: number;
  publicIpBlock: PublicIpBlockOption;
  otcBdt: number;
  mrcBdt: number;
  slaPct: number;
  status: CorporateDiaStage;
  createdAt: string;
  updatedAt: string;
}

interface CorporateDiaTrackerModuleProps {
  popStations?: PopStation[];
  splitters?: OpticalSplitter[];
  ispProfile?: IspProfile;
  companyName?: string;
  onNotify?: (msg: string, tone?: 'success' | 'error') => void;
}

const STORAGE_KEY = 'fibercore_corporate_dia_v1';

const STAGES: CorporateDiaStage[] = [
  'Feasibility Check',
  'Quotation Sent',
  'Fiber Laying',
  'Active',
];

const SEED_LEADS: CorporateDiaLead[] = [
  {
    id: 'cdia-01',
    leadCode: 'DIA-2026-01',
    companyName: 'Apex Commercial Bank PLC — Gulshan Head Office',
    contactPerson: 'Tariqul Islam (VP, IT Infrastructure)',
    addressGps: 'Plot 28, Gulshan Avenue, Dhaka-1212 (23.7925, 90.4078)',
    nearestPopTj: 'Gulshan-2 Core PoP / TJ-GLS-04',
    fiberDropMeters: 340,
    bandwidthMbps: 500,
    publicIpBlock: '/28',
    otcBdt: 25000,
    mrcBdt: 115000,
    slaPct: 99.98,
    status: 'Active',
    createdAt: '2026-08-14T10:00:00.000Z',
    updatedAt: '2026-09-01T15:30:00.000Z',
  },
  {
    id: 'cdia-02',
    leadCode: 'DIA-2026-02',
    companyName: 'Bengal Garments & Knitwear Exports Ltd.',
    contactPerson: 'Engr. Kamruzzaman (Head of ERP)',
    addressGps: 'Sector 7, Ashulia Industrial Zone, Savar (23.8981, 90.3204)',
    nearestPopTj: 'Uttara-Ashulia PoP / TJ-ASH-11',
    fiberDropMeters: 780,
    bandwidthMbps: 300,
    publicIpBlock: '/29',
    otcBdt: 35000,
    mrcBdt: 72000,
    slaPct: 99.95,
    status: 'Active',
    createdAt: '2026-09-10T09:00:00.000Z',
    updatedAt: '2026-10-04T11:20:00.000Z',
  },
  {
    id: 'cdia-03',
    leadCode: 'DIA-2026-03',
    companyName: 'Evercare Diagnostic & Medical Tower',
    contactPerson: 'Dr. Farhana Yasmin (Ops Director)',
    addressGps: 'Road 14, Dhanmondi, Dhaka-1209 (23.7465, 90.3760)',
    nearestPopTj: 'Dhanmondi Ring PoP / TJ-DHN-02',
    fiberDropMeters: 460,
    bandwidthMbps: 200,
    publicIpBlock: '/29',
    otcBdt: 18000,
    mrcBdt: 52000,
    slaPct: 99.95,
    status: 'Fiber Laying',
    createdAt: '2026-11-18T11:15:00.000Z',
    updatedAt: '2026-12-06T16:40:00.000Z',
  },
  {
    id: 'cdia-04',
    leadCode: 'DIA-2026-04',
    companyName: 'Vertex Logistics & Freight Hub (Chattogram)',
    contactPerson: 'Ariful Haque (IT Lead)',
    addressGps: 'Agrabad C/A, Chattogram (22.3264, 91.8117)',
    nearestPopTj: 'Agrabad PoP / TJ-AGR-07',
    fiberDropMeters: 620,
    bandwidthMbps: 250,
    publicIpBlock: '/28',
    otcBdt: 28000,
    mrcBdt: 64000,
    slaPct: 99.95,
    status: 'Quotation Sent',
    createdAt: '2026-12-02T08:45:00.000Z',
    updatedAt: '2026-12-08T10:10:00.000Z',
  },
  {
    id: 'cdia-05',
    leadCode: 'DIA-2026-05',
    companyName: 'Nordic Tech BPO & Software Park',
    contactPerson: 'Nafis Chowdhury (Systems Manager)',
    addressGps: 'Mohakhali DOHS, Road 22, Dhaka (23.7810, 90.3956)',
    nearestPopTj: 'Banani-Mohakhali PoP / TJ-MHK-05',
    fiberDropMeters: 290,
    bandwidthMbps: 1000,
    publicIpBlock: '/28',
    otcBdt: 40000,
    mrcBdt: 195000,
    slaPct: 99.99,
    status: 'Feasibility Check',
    createdAt: '2026-12-10T12:00:00.000Z',
    updatedAt: '2026-12-10T12:00:00.000Z',
  },
];

interface LeadFormState {
  companyName: string;
  contactPerson: string;
  addressGps: string;
  nearestPopTj: string;
  fiberDropMeters: string;
  bandwidthMbps: string;
  publicIpBlock: PublicIpBlockOption;
  otcBdt: string;
  mrcBdt: string;
  slaPct: string;
  status: CorporateDiaStage;
}

const EMPTY_FORM: LeadFormState = {
  companyName: '',
  contactPerson: '',
  addressGps: '',
  nearestPopTj: '',
  fiberDropMeters: '350',
  bandwidthMbps: '200',
  publicIpBlock: '/29',
  otcBdt: '20000',
  mrcBdt: '55000',
  slaPct: '99.95',
  status: 'Feasibility Check',
};

function loadLeads(): CorporateDiaLead[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_LEADS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore
  }
  return SEED_LEADS;
}

function formatBdt(val: number): string {
  return `৳${Math.round(val).toLocaleString('en-US')}`;
}

function stageBadgeClass(stage: CorporateDiaStage): string {
  switch (stage) {
    case 'Feasibility Check':
      return 'border-amber-500/40 bg-amber-500/15 text-amber-300';
    case 'Quotation Sent':
      return 'border-sky-500/40 bg-sky-500/15 text-sky-300';
    case 'Fiber Laying':
      return 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300';
    case 'Active':
      return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
  }
}

export const CorporateDiaTrackerModule: React.FC<CorporateDiaTrackerModuleProps> = ({
  popStations = [],
  splitters = [],
  ispProfile,
  companyName,
  onNotify,
}) => {
  const [leads, setLeads] = useState<CorporateDiaLead[]>(() => loadLeads());
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'ALL' | CorporateDiaStage>('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<CorporateDiaLead | null>(null);
  const [form, setForm] = useState<LeadFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const [quoteLead, setQuoteLead] = useState<CorporateDiaLead | null>(null);
  const [quoteVatPct, setQuoteVatPct] = useState('5');
  const [quoteValidityDays, setQuoteValidityDays] = useState('15');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const issuerCompany =
    companyName || ispProfile?.companyName || 'Alo Communications Limited (Enterprise DIA)';
  const issuerPhone = ispProfile?.hotline || '+880 9611-889900';
  const issuerEmail = ispProfile?.supportEmail || 'enterprise@alocommunications.net.bd';

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
    } catch {
      // ignore
    }
  }, [leads]);

  const popTjSuggestions = useMemo(() => {
    const set = new Set<string>();
    popStations.forEach((p) => set.add(`${p.name} (${p.code})`));
    splitters.forEach((s) => set.add(`TJ / Splitter ${s.code} — ${s.locationAddress}`));
    return Array.from(set);
  }, [popStations, splitters]);

  const stageCounts = useMemo(() => {
    const counts: Record<CorporateDiaStage, { count: number; mrc: number }> = {
      'Feasibility Check': { count: 0, mrc: 0 },
      'Quotation Sent': { count: 0, mrc: 0 },
      'Fiber Laying': { count: 0, mrc: 0 },
      Active: { count: 0, mrc: 0 },
    };
    for (const l of leads) {
      counts[l.status].count++;
      counts[l.status].mrc += l.mrcBdt;
    }
    return counts;
  }, [leads]);

  const totalActiveDiaMbps = useMemo(
    () => leads.filter((l) => l.status === 'Active').reduce((s, l) => s + l.bandwidthMbps, 0),
    [leads]
  );

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((l) => {
      if (stageFilter !== 'ALL' && l.status !== stageFilter) return false;
      if (!q) return true;
      return [
        l.leadCode,
        l.companyName,
        l.contactPerson,
        l.addressGps,
        l.nearestPopTj,
        l.publicIpBlock,
        l.status,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [leads, searchQuery, stageFilter]);

  function openNewModal() {
    setEditingLead(null);
    setForm({
      ...EMPTY_FORM,
      nearestPopTj: popTjSuggestions[0] || 'Gulshan-2 Core PoP / TJ-01',
    });
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(lead: CorporateDiaLead) {
    setEditingLead(lead);
    setForm({
      companyName: lead.companyName,
      contactPerson: lead.contactPerson,
      addressGps: lead.addressGps,
      nearestPopTj: lead.nearestPopTj,
      fiberDropMeters: String(lead.fiberDropMeters),
      bandwidthMbps: String(lead.bandwidthMbps),
      publicIpBlock: lead.publicIpBlock,
      otcBdt: String(lead.otcBdt),
      mrcBdt: String(lead.mrcBdt),
      slaPct: String(lead.slaPct),
      status: lead.status,
    });
    setFormError(null);
    setModalOpen(true);
  }

  function handleSaveLead(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const company = form.companyName.trim();
    const address = form.addressGps.trim();
    const popTj = form.nearestPopTj.trim();
    const dropMeters = Math.max(0, Math.round(Number(form.fiberDropMeters) || 0));
    const bwMbps = Math.max(1, Math.round(Number(form.bandwidthMbps) || 0));
    const otc = Math.max(0, Math.round(Number(form.otcBdt) || 0));
    const mrc = Math.max(0, Math.round(Number(form.mrcBdt) || 0));
    const sla = Math.min(100, Math.max(95, Number(form.slaPct) || 99.95));

    if (!company) {
      setFormError('Company Name is required.');
      return;
    }
    if (!address) {
      setFormError('Address / GPS coordinates are required.');
      return;
    }
    if (!popTj) {
      setFormError('Nearest PoP / TJ Box is required.');
      return;
    }

    const nowIso = new Date().toISOString();

    if (editingLead) {
      setLeads((prev) =>
        prev.map((l) =>
          l.id === editingLead.id
            ? {
                ...l,
                companyName: company,
                contactPerson: form.contactPerson.trim() || 'IT Procurement Team',
                addressGps: address,
                nearestPopTj: popTj,
                fiberDropMeters: dropMeters,
                bandwidthMbps: bwMbps,
                publicIpBlock: form.publicIpBlock,
                otcBdt: otc,
                mrcBdt: mrc,
                slaPct: sla,
                status: form.status,
                updatedAt: nowIso,
              }
            : l
        )
      );
      onNotify?.(`Updated Corporate DIA record for ${company}.`, 'success');
    } else {
      const nextNum = String(leads.length + 1).padStart(2, '0');
      const newLead: CorporateDiaLead = {
        id: `cdia-${Date.now()}`,
        leadCode: `DIA-2026-${nextNum}`,
        companyName: company,
        contactPerson: form.contactPerson.trim() || 'IT Procurement Team',
        addressGps: address,
        nearestPopTj: popTj,
        fiberDropMeters: dropMeters,
        bandwidthMbps: bwMbps,
        publicIpBlock: form.publicIpBlock,
        otcBdt: otc,
        mrcBdt: mrc,
        slaPct: sla,
        status: form.status,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setLeads((prev) => [newLead, ...prev]);
      onNotify?.(`Added Corporate DIA lead "${company}" (${bwMbps} Mbps).`, 'success');
    }

    setModalOpen(false);
    setEditingLead(null);
  }

  function handleAdvanceStage(lead: CorporateDiaLead) {
    const idx = STAGES.indexOf(lead.status);
    if (idx < 0 || idx >= STAGES.length - 1) return;
    const nextStage = STAGES[idx + 1];
    setLeads((prev) =>
      prev.map((l) =>
        l.id === lead.id ? { ...l, status: nextStage, updatedAt: new Date().toISOString() } : l
      )
    );
    onNotify?.(`${lead.companyName} moved to "${nextStage}".`, 'success');
  }

  function handleChangeStage(lead: CorporateDiaLead, nextStage: CorporateDiaStage) {
    setLeads((prev) =>
      prev.map((l) =>
        l.id === lead.id ? { ...l, status: nextStage, updatedAt: new Date().toISOString() } : l
      )
    );
    onNotify?.(`${lead.companyName} status updated to "${nextStage}".`, 'success');
  }

  function handleDeleteLead(id: string) {
    const target = leads.find((l) => l.id === id);
    setLeads((prev) => prev.filter((l) => l.id !== id));
    setConfirmDeleteId(null);
    if (target) onNotify?.(`Deleted corporate lead "${target.companyName}".`, 'success');
  }

  function handleExportCsv() {
    const headers = [
      'Lead Code',
      'Company Name',
      'Contact Person',
      'Address / GPS',
      'Nearest PoP / TJ Box',
      'Fiber Drop (m)',
      'DIA Bandwidth (Mbps)',
      'Public IP Block',
      'OTC (BDT)',
      'MRC (BDT)',
      'SLA (%)',
      'Workflow Status',
    ];
    const rows = filteredLeads.map((l) =>
      [
        l.leadCode,
        l.companyName,
        l.contactPerson,
        l.addressGps,
        l.nearestPopTj,
        l.fiberDropMeters,
        l.bandwidthMbps,
        l.publicIpBlock,
        l.otcBdt,
        l.mrcBdt,
        l.slaPct,
        l.status,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Corporate_DIA_Pipeline_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify?.(`Exported ${filteredLeads.length} Corporate DIA leads to CSV.`, 'success');
  }

  function handleDownloadQuotationPdf(lead: CorporateDiaLead) {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const vatRate = Math.max(0, Number(quoteVatPct) || 0);
    const otcVat = Math.round((lead.otcBdt * vatRate) / 100);
    const mrcVat = Math.round((lead.mrcBdt * vatRate) / 100);
    const totalOtc = lead.otcBdt + otcVat;
    const totalMrc = lead.mrcBdt + mrcVat;
    const firstMonthPayable = totalOtc + totalMrc;
    const today = new Date().toISOString().slice(0, 10);

    doc.setFillColor(12, 22, 42);
    doc.rect(0, 0, 210, 30, 'F');
    doc.setDrawColor(6, 182, 212);
    doc.setLineWidth(0.9);
    doc.line(0, 30, 210, 30);

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(issuerCompany.toUpperCase(), 15, 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(186, 230, 253);
    doc.text(`Dedicated Internet Access (DIA) Commercial Proposal   |   ${issuerPhone}   |   ${issuerEmail}`, 15, 22);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('CORPORATE DIA COMMERCIAL QUOTATION (OTC + MRC)', 105, 42, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Ref: QT-${lead.leadCode}   |   Date: ${today}   |   Validity: ${quoteValidityDays || '15'} Days`,
      105,
      48,
      { align: 'center' }
    );

    autoTable(doc, {
      startY: 54,
      margin: { left: 15, right: 15 },
      head: [['Client & Optical Feasibility Specification', 'Details']],
      body: [
        ['Client Company Name', lead.companyName],
        ['Attention / Contact', lead.contactPerson],
        ['Site Address / GPS', lead.addressGps],
        ['Nearest PoP / TJ Box Handoff', lead.nearestPopTj],
        ['Surveyed Fiber Drop Distance', `${lead.fiberDropMeters} meters (Armored Single-Mode G.652D)`],
        ['Committed DIA Bandwidth', `${lead.bandwidthMbps} Mbps (1:1 Full Duplex Dedicated)`],
        ['Public IPv4 Allocation', `${lead.publicIpBlock} Routed Static Public IP Block`],
        ['Service Level Agreement (SLA)', `${lead.slaPct}% Guaranteed Uptime with 24/7 Enterprise NOC`],
      ],
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
      columnStyles: { 0: { cellWidth: 66, fontStyle: 'bold', fillColor: [248, 250, 252] } },
      theme: 'grid',
    });

    const afterSpecY =
      (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY
        ? (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
        : 138;

    autoTable(doc, {
      startY: afterSpecY,
      margin: { left: 15, right: 15 },
      head: [['Charge Component', 'Base Amount (BDT)', `VAT (${vatRate}%)`, 'Total Payable (BDT)']],
      body: [
        [
          `One-Time Installation & Fiber Drop (${lead.fiberDropMeters}m OTC)`,
          lead.otcBdt.toLocaleString('en-US'),
          otcVat.toLocaleString('en-US'),
          totalOtc.toLocaleString('en-US'),
        ],
        [
          `Monthly Recurring Charge (${lead.bandwidthMbps} Mbps DIA + ${lead.publicIpBlock} IP MRC)`,
          lead.mrcBdt.toLocaleString('en-US'),
          mrcVat.toLocaleString('en-US'),
          totalMrc.toLocaleString('en-US'),
        ],
        [
          'TOTAL FIRST-MONTH INVOICE (OTC + 1ST MONTH MRC)',
          (lead.otcBdt + lead.mrcBdt).toLocaleString('en-US'),
          (otcVat + mrcVat).toLocaleString('en-US'),
          `BDT ${firstMonthPayable.toLocaleString('en-US')}`,
        ],
      ],
      headStyles: { fillColor: [8, 145, 178], textColor: [255, 255, 255], fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [15, 23, 42] },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index === 2) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [240, 253, 250];
        }
      },
      theme: 'grid',
    });

    const afterPriceY =
      (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY
        ? (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12
        : 205;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      'Terms: Fiber laying & media converter/SFP handoff completed within 3–5 business days upon work order confirmation. 100% OTC + 1st Month MRC payable upon successful link commissioning.',
      15,
      afterPriceY,
      { maxWidth: 180 }
    );

    const safeFile = `Quotation_DIA_${lead.companyName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '')}.pdf`;
    doc.save(safeFile);
    onNotify?.(`Downloaded Corporate DIA Quotation PDF (${safeFile}).`, 'success');
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="neu-obsidian-frame rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-cyan-400">
              <Building2 className="h-3.5 w-3.5" />
              <span>Enterprise Dedicated Internet Access · /corporate-dia</span>
            </div>
            <h2 className="mt-1 font-display text-lg font-bold text-slate-100">
              Corporate DIA &amp; Feasibility Tracker
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Track enterprise DIA leads from Feasibility Check through Quotation Sent, Fiber Laying, and Active delivery with printable OTC + MRC commercial proposals.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-cyan-400" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+ New Corporate Lead / Connection</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4-Stage Pipeline Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {STAGES.map((stage, idx) => {
          const info = stageCounts[stage];
          const isSelected = stageFilter === stage;
          return (
            <button
              key={stage}
              type="button"
              onClick={() => setStageFilter((prev) => (prev === stage ? 'ALL' : stage))}
              className={`noc-card rounded-xl p-4 text-left transition-all cursor-pointer ${
                isSelected ? 'ring-1 ring-cyan-400 bg-cyan-950/20' : 'hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <span>
                  {idx + 1}. {stage}
                </span>
                <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${stageBadgeClass(stage)}`}>
                  {info.count}
                </span>
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
                {formatBdt(info.mrc)}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {stage === 'Active'
                  ? `Active MRC · ${totalActiveDiaMbps.toLocaleString()} Mbps DIA`
                  : 'Monthly Recurring Pipeline'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Table & Search */}
      <div className="noc-card rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="relative min-w-[260px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search company, GPS/address, nearest PoP/TJ box, IP block..."
              className="w-full rounded-lg border border-slate-700/80 bg-[#080e1c] py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStageFilter('ALL')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                stageFilter === 'ALL'
                  ? 'bg-cyan-600 text-white'
                  : 'border border-slate-700/80 bg-[#080e1c] text-slate-300 hover:border-cyan-500/40'
              }`}
            >
              All ({leads.length})
            </button>
            {STAGES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  stageFilter === st
                    ? 'bg-cyan-600 text-white'
                    : 'border border-slate-700/80 bg-[#080e1c] text-slate-300 hover:border-cyan-500/40'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1060px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">Company &amp; Address / GPS</th>
                <th className="py-2.5 px-3">Nearest PoP / TJ &amp; Drop</th>
                <th className="py-2.5 px-3">DIA BW &amp; IP Block</th>
                <th className="py-2.5 px-3 text-right">OTC / MRC (BDT)</th>
                <th className="py-2.5 px-3 text-center">SLA</th>
                <th className="py-2.5 px-3">Workflow Stage</th>
                <th className="py-2.5 pl-3 text-right">Actions &amp; Quotation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                    No Corporate DIA leads match the current search or stage filter.
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => {
                  const stageIdx = STAGES.indexOf(lead.status);
                  const nextStage = stageIdx < STAGES.length - 1 ? STAGES[stageIdx + 1] : null;
                  return (
                    <tr key={lead.id} className="transition-colors hover:bg-slate-800/30">
                      <td className="py-3.5 pr-3 align-top">
                        <div className="font-semibold text-slate-100">{lead.companyName}</div>
                        <div className="mt-0.5 flex items-start gap-1 text-[11px] text-slate-400">
                          <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-cyan-400" />
                          <span>{lead.addressGps}</span>
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                          {lead.leadCode} · {lead.contactPerson}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top">
                        <div className="font-medium text-slate-200">{lead.nearestPopTj}</div>
                        <div className="mt-0.5 font-mono text-[11px] text-cyan-300 tabular-nums">
                          Drop: {lead.fiberDropMeters} meters
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top font-mono">
                        <div className="text-sm font-bold text-slate-100 tabular-nums">
                          {lead.bandwidthMbps} Mbps DIA
                        </div>
                        <div className="mt-0.5 text-[11px] text-sky-300">
                          Public IP: {lead.publicIpBlock}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-emerald-300">
                          MRC {formatBdt(lead.mrcBdt)}
                        </div>
                        <div className="text-[11px] text-amber-300">
                          OTC {formatBdt(lead.otcBdt)}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top text-center font-mono">
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-300 tabular-nums">
                          <ShieldCheck className="h-3 w-3" />
                          {lead.slaPct}%
                        </span>
                      </td>

                      <td className="py-3.5 px-3 align-top">
                        <select
                          value={lead.status}
                          onChange={(e) =>
                            handleChangeStage(lead, e.target.value as CorporateDiaStage)
                          }
                          className={`rounded-md border px-2 py-1 font-mono text-[11px] font-bold focus:outline-none cursor-pointer ${stageBadgeClass(
                            lead.status
                          )}`}
                        >
                          {STAGES.map((st) => (
                            <option key={st} value={st} className="bg-slate-900 text-slate-100">
                              {st}
                            </option>
                          ))}
                        </select>
                        {nextStage && (
                          <div className="mt-1.5">
                            <button
                              type="button"
                              onClick={() => handleAdvanceStage(lead)}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                            >
                              <span>Advance → {nextStage}</span>
                              <ArrowRight className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 pl-3 align-top text-right whitespace-nowrap">
                        <div className="flex flex-col items-end gap-1.5">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setQuoteLead(lead)}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
                            >
                              <FileText className="h-3 w-3" />
                              <span>Quotation / Print</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(lead)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-500/50 cursor-pointer"
                            >
                              <Edit3 className="h-3 w-3" />
                              <span>Edit</span>
                            </button>
                          </div>
                          {confirmDeleteId === lead.id ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteLead(lead.id)}
                              className="rounded-md bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-rose-500 cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(lead.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/70 px-2 py-0.5 text-[10px] text-slate-400 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="h-2.5 w-2.5" />
                              <span>Remove</span>
                            </button>
                          )}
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

      {/* Add / Edit Corporate Lead Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-700/80 bg-[#0b1222] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-cyan-400">
                  <Radio className="h-3.5 w-3.5" />
                  <span>Corporate DIA Feasibility &amp; Provisioning</span>
                </div>
                <h3 className="mt-0.5 font-display text-base font-bold text-slate-100">
                  {editingLead
                    ? `Edit Lead — ${editingLead.companyName}`
                    : '+ New Corporate Lead / Connection'}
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

            <form onSubmit={handleSaveLead} className="mt-5 space-y-4">
              {formError && (
                <div className="rounded-lg border border-rose-500/50 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.companyName}
                    onChange={(e) => setForm((f) => ({ ...f, companyName: e.target.value }))}
                    placeholder="e.g. Prime Bank PLC — Banani Branch"
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    value={form.contactPerson}
                    onChange={(e) => setForm((f) => ({ ...f, contactPerson: e.target.value }))}
                    placeholder="e.g. Head of IT Operations"
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Workflow Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value as CorporateDiaStage }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Address / GPS Coordinates *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.addressGps}
                    onChange={(e) => setForm((f) => ({ ...f, addressGps: e.target.value }))}
                    placeholder="e.g. Plot 19, Gulshan-1, Dhaka (23.7808, 90.4168)"
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Nearest PoP / TJ Box *
                  </label>
                  <input
                    type="text"
                    list="corporate-dia-pop-tj"
                    required
                    value={form.nearestPopTj}
                    onChange={(e) => setForm((f) => ({ ...f, nearestPopTj: e.target.value }))}
                    placeholder="e.g. Banani PoP / TJ-BN-04"
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                  <datalist id="corporate-dia-pop-tj">
                    {popTjSuggestions.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Fiber Drop Distance (meters) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.fiberDropMeters}
                    onChange={(e) => setForm((f) => ({ ...f, fiberDropMeters: e.target.value }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Required DIA Bandwidth (Mbps) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.bandwidthMbps}
                    onChange={(e) => setForm((f) => ({ ...f, bandwidthMbps: e.target.value }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Public IP Block
                  </label>
                  <select
                    value={form.publicIpBlock}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        publicIpBlock: e.target.value as PublicIpBlockOption,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-cyan-200 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="/29">/29 (6 Usable Public IPs)</option>
                    <option value="/28">/28 (14 Usable Public IPs)</option>
                    <option value="/27">/27 (30 Usable Public IPs)</option>
                    <option value="/30">/30 (2 Usable Point-to-Point IPs)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    One-Time Charge — OTC (BDT)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.otcBdt}
                    onChange={(e) => setForm((f) => ({ ...f, otcBdt: e.target.value }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Monthly Charge — MRC (BDT)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.mrcBdt}
                      onChange={(e) => setForm((f) => ({ ...f, mrcBdt: e.target.value }))}
                      className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      SLA Guarantee (%)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="95"
                      max="100"
                      value={form.slaPct}
                      onChange={(e) => setForm((f) => ({ ...f, slaPct: e.target.value }))}
                      className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-emerald-300 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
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
                  <span>{editingLead ? 'Save Changes' : 'Create Corporate Lead'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable OTC + MRC Quotation View Modal */}
      {quoteLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-emerald-500/40 bg-[#0b1222] p-6 shadow-2xl space-y-5">
            <div className="no-print flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                  Printable OTC + MRC Commercial Quotation
                </div>
                <h3 className="mt-0.5 font-display text-base font-bold text-slate-100">
                  {quoteLead.companyName} ({quoteLead.leadCode})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQuoteLead(null)}
                className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="no-print grid grid-cols-2 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  VAT Rate (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="25"
                  value={quoteVatPct}
                  onChange={(e) => setQuoteVatPct(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Quotation Validity (Days)
                </label>
                <input
                  type="number"
                  min="1"
                  max="90"
                  value={quoteValidityDays}
                  onChange={(e) => setQuoteValidityDays(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
            </div>

            {/* Paper Quotation Sheet */}
            {(() => {
              const vatPct = Math.max(0, Number(quoteVatPct) || 0);
              const otcVat = Math.round((quoteLead.otcBdt * vatPct) / 100);
              const mrcVat = Math.round((quoteLead.mrcBdt * vatPct) / 100);
              const totalOtc = quoteLead.otcBdt + otcVat;
              const totalMrc = quoteLead.mrcBdt + mrcVat;
              return (
                <div className="rounded-xl border border-slate-300 bg-white p-6 text-slate-900 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-slate-900 pb-3">
                    <div>
                      <div className="font-display text-sm font-extrabold uppercase text-slate-900">
                        {issuerCompany}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Enterprise DIA &amp; Fiber Solutions · {issuerPhone} · {issuerEmail}
                      </div>
                    </div>
                    <div className="text-right font-mono text-[10px] text-slate-600">
                      <div className="font-bold text-slate-900">COMMERCIAL QUOTATION</div>
                      <div>Ref: QT-{quoteLead.leadCode}</div>
                      <div>Valid: {quoteValidityDays} Days</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-2">
                    <div>
                      <span className="text-slate-500">Client:</span>{' '}
                      <strong className="text-slate-900">{quoteLead.companyName}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Attention:</span>{' '}
                      <strong className="text-slate-900">{quoteLead.contactPerson}</strong>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-slate-500">Site / GPS:</span>{' '}
                      <strong className="text-slate-900">{quoteLead.addressGps}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Nearest PoP / TJ:</span>{' '}
                      <strong className="text-slate-900">{quoteLead.nearestPopTj}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Fiber Drop:</span>{' '}
                      <strong className="font-mono text-slate-900">{quoteLead.fiberDropMeters}m</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Bandwidth &amp; IP:</span>{' '}
                      <strong className="font-mono text-cyan-800">
                        {quoteLead.bandwidthMbps} Mbps DIA · {quoteLead.publicIpBlock}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">SLA Guarantee:</span>{' '}
                      <strong className="font-mono text-emerald-800">{quoteLead.slaPct}%</strong>
                    </div>
                  </div>

                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-300 bg-slate-100 text-left text-[10px] uppercase text-slate-700">
                        <th className="p-2">Item Description</th>
                        <th className="p-2 text-right">Base (BDT)</th>
                        <th className="p-2 text-right">VAT ({vatPct}%)</th>
                        <th className="p-2 text-right">Total (BDT)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                      <tr>
                        <td className="p-2 font-sans text-slate-800">
                          One-Time Charge (OTC) — {quoteLead.fiberDropMeters}m Fiber Laying &amp; Handoff
                        </td>
                        <td className="p-2 text-right">{formatBdt(quoteLead.otcBdt)}</td>
                        <td className="p-2 text-right">{formatBdt(otcVat)}</td>
                        <td className="p-2 text-right font-bold">{formatBdt(totalOtc)}</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-sans text-slate-800">
                          Monthly Recurring Charge (MRC) — {quoteLead.bandwidthMbps} Mbps DIA ({quoteLead.publicIpBlock})
                        </td>
                        <td className="p-2 text-right">{formatBdt(quoteLead.mrcBdt)}</td>
                        <td className="p-2 text-right">{formatBdt(mrcVat)}</td>
                        <td className="p-2 text-right font-bold">{formatBdt(totalMrc)}</td>
                      </tr>
                      <tr className="bg-emerald-50 font-bold text-emerald-950">
                        <td className="p-2 font-sans">Total First-Month Payable (OTC + 1st Month MRC)</td>
                        <td className="p-2 text-right">
                          {formatBdt(quoteLead.otcBdt + quoteLead.mrcBdt)}
                        </td>
                        <td className="p-2 text-right">{formatBdt(otcVat + mrcVat)}</td>
                        <td className="p-2 text-right">{formatBdt(totalOtc + totalMrc)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            })()}

            <div className="no-print flex flex-wrap justify-end gap-2 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={() => setQuoteLead(null)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Quotation</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadQuotationPdf(quoteLead)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Quotation PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

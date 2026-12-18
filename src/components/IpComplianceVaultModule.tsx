import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Calculator,
  CheckCircle2,
  Download,
  Edit3,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { IspProfile } from '../types';

export type SyslogRetentionStatus =
  | 'Compliant (365d Archived)'
  | 'Pending Verification'
  | 'Non-Compliant';

export type LiMirrorStatus = 'Active (Mirrored)' | 'Pending Cutover' | 'Not Configured';

export interface IpSubnetRecord {
  id: string;
  cidrBlock: string;
  ipFamily: 'IPv4' | 'IPv6';
  assignedClient: string;
  assignmentDate: string;
  syslogRetentionStatus: SyslogRetentionStatus;
  liMirroringStatus: LiMirrorStatus;
  popRouter: string;
  notes: string;
  updatedAt: string;
}

interface IpComplianceVaultModuleProps {
  ispProfile?: IspProfile;
  companyName?: string;
  onNotify?: (msg: string, tone?: 'success' | 'error') => void;
}

const STORAGE_KEY = 'fibercore_ip_compliance_vault_v1';
const WHOLESALE_KEY = 'fibercore_wholesale_subisp_v1';
const CORPORATE_DIA_KEY = 'fibercore_corporate_dia_v1';
const DARK_FIBER_KEY = 'fibercore_dark_fiber_leasing_v1';
const COLO_KEY = 'fibercore_pop_colocation_racks_v1';

const SEED_SUBNETS: IpSubnetRecord[] = [
  {
    id: 'ip-01',
    cidrBlock: '103.145.122.0/24',
    ipFamily: 'IPv4',
    assignedClient: 'DeltaWave Broadband & Communications Ltd. (AS139880)',
    assignmentDate: '2025-08-12',
    syslogRetentionStatus: 'Compliant (365d Archived)',
    liMirroringStatus: 'Active (Mirrored)',
    popRouter: 'Core-BNG-Dhaka-01 (Mirpur)',
    notes: 'RPKI ROA Valid · CGNAT & IPDR exported to Graylog Vault',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'ip-02',
    cidrBlock: '2401:e840::/32',
    ipFamily: 'IPv6',
    assignedClient: 'DeltaWave Broadband & Communications Ltd. (AS139880)',
    assignmentDate: '2025-08-15',
    syslogRetentionStatus: 'Compliant (365d Archived)',
    liMirroringStatus: 'Active (Mirrored)',
    popRouter: 'Core-BNG-Dhaka-01 (Mirpur)',
    notes: 'APNIC Dual-Stack IPv6 PA allocation · Flow telemetry mirrored',
    updatedAt: '2026-12-01T10:05:00.000Z',
  },
  {
    id: 'ip-03',
    cidrBlock: '103.178.44.0/23',
    ipFamily: 'IPv4',
    assignedClient: 'PadmaLink CyberNet (Sub-ISP — Rajshahi)',
    assignmentDate: '2025-11-01',
    syslogRetentionStatus: 'Compliant (365d Archived)',
    liMirroringStatus: 'Active (Mirrored)',
    popRouter: 'Edge-Rajshahi-CCR2216',
    notes: 'NTTN S-VLAN 2412 · LI optical TAP port 1/14 active',
    updatedAt: '2026-11-28T09:15:00.000Z',
  },
  {
    id: 'ip-04',
    cidrBlock: '103.145.124.16/28',
    ipFamily: 'IPv4',
    assignedClient: 'Apex Commercial Bank PLC — Gulshan Head Office',
    assignmentDate: '2026-09-01',
    syslogRetentionStatus: 'Compliant (365d Archived)',
    liMirroringStatus: 'Active (Mirrored)',
    popRouter: 'Gulshan-2 Core PoP',
    notes: 'Dedicated Enterprise DIA /28 static block',
    updatedAt: '2026-12-02T14:20:00.000Z',
  },
  {
    id: 'ip-05',
    cidrBlock: '103.204.90.0/24',
    ipFamily: 'IPv4',
    assignedClient: 'Surma Valley ISP & Cable (Sylhet)',
    assignmentDate: '2026-01-14',
    syslogRetentionStatus: 'Pending Verification',
    liMirroringStatus: 'Pending Cutover',
    popRouter: 'Sylhet-Zindabazar-BNG',
    notes: 'Pending final syslog collector checksum audit',
    updatedAt: '2026-12-05T11:30:00.000Z',
  },
];

interface SubnetFormState {
  cidrBlock: string;
  assignedClient: string;
  assignmentDate: string;
  syslogRetentionStatus: SyslogRetentionStatus;
  liMirroringStatus: LiMirrorStatus;
  popRouter: string;
  notes: string;
}

const EMPTY_FORM: SubnetFormState = {
  cidrBlock: '',
  assignedClient: '',
  assignmentDate: new Date().toISOString().slice(0, 10),
  syslogRetentionStatus: 'Compliant (365d Archived)',
  liMirroringStatus: 'Active (Mirrored)',
  popRouter: 'Core-BNG-Dhaka-01',
  notes: '',
};

function detectIpFamily(cidr: string): 'IPv4' | 'IPv6' {
  return cidr.includes(':') ? 'IPv6' : 'IPv4';
}

function estimateSubnetSizeLabel(cidr: string): string {
  const parts = cidr.split('/');
  if (parts.length !== 2) return 'Custom';
  const prefix = Number(parts[1]);
  if (!Number.isFinite(prefix)) return 'Custom';
  if (cidr.includes(':')) {
    return `/${prefix} IPv6`;
  }
  if (prefix >= 0 && prefix <= 32) {
    const total = Math.pow(2, 32 - prefix);
    const usable = prefix <= 30 ? Math.max(0, total - 2) : total;
    return `${usable.toLocaleString('en-US')} usable IPs`;
  }
  return 'Custom';
}

function loadSubnets(): IpSubnetRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_SUBNETS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore
  }
  return SEED_SUBNETS;
}

function gatherLiveMonthlyRevenue(): {
  wholesaleBdt: number;
  corporateDiaBdt: number;
  darkFiberBdt: number;
  colocationBdt: number;
  totalBdt: number;
  clientSuggestions: string[];
} {
  let wholesaleBdt = 0;
  let corporateDiaBdt = 0;
  let darkFiberBdt = 0;
  let colocationBdt = 0;
  const suggestions = new Set<string>();

  try {
    const rawWhl = window.localStorage.getItem(WHOLESALE_KEY);
    if (rawWhl) {
      const parsed = JSON.parse(rawWhl);
      if (Array.isArray(parsed)) {
        for (const c of parsed) {
          if (c?.name) suggestions.add(`${c.name} (${c.clientAsn || 'Sub-ISP'})`);
          if (c?.status === 'Active') {
            wholesaleBdt +=
              (Number(c.iigMbps) || 0) * (Number(c.iigRateBdt) || 0) +
              (Number(c.bdixMbps) || 0) * (Number(c.bdixRateBdt) || 0) +
              (Number(c.cdnMbps) || 0) * (Number(c.cdnRateBdt) || 0);
          }
        }
      }
    } else {
      wholesaleBdt = 440500 + 260400 + 604000;
    }
  } catch {
    // ignore
  }

  try {
    const rawCorp = window.localStorage.getItem(CORPORATE_DIA_KEY);
    if (rawCorp) {
      const parsed = JSON.parse(rawCorp);
      if (Array.isArray(parsed)) {
        for (const l of parsed) {
          if (l?.companyName) suggestions.add(l.companyName);
          if (l?.status === 'Active') {
            corporateDiaBdt += Number(l.mrcBdt) || 0;
          }
        }
      }
    } else {
      corporateDiaBdt = 115000 + 72000;
    }
  } catch {
    // ignore
  }

  try {
    const rawDf = window.localStorage.getItem(DARK_FIBER_KEY);
    if (rawDf) {
      const parsed = JSON.parse(rawDf);
      const leases = Array.isArray(parsed?.leases) ? parsed.leases : [];
      for (const ls of leases) {
        if (ls?.clientName) suggestions.add(ls.clientName);
        if (ls?.status === 'Active') {
          const coreCount = Array.isArray(ls.coreNumbers) ? ls.coreNumbers.length : 0;
          darkFiberBdt += (Number(ls.leasedDistanceKm) || 0) * coreCount * (Number(ls.ratePerKmCoreBdt) || 0);
        }
      }
    }
  } catch {
    // ignore
  }

  try {
    const rawColo = window.localStorage.getItem(COLO_KEY);
    if (rawColo) {
      const parsed = JSON.parse(rawColo);
      const tenants = Array.isArray(parsed?.assignments) ? parsed.assignments : [];
      for (const t of tenants) {
        if (t?.clientName) suggestions.add(t.clientName);
        const uCount = Math.max(1, (Number(t.endU) || 1) - (Number(t.startU) || 1) + 1);
        colocationBdt +=
          uCount * (Number(t.ratePerUBdt) || 0) +
          (Number(t.powerLoadKw) || 0) * (Number(t.ratePerKwBdt) || 0) +
          (Number(t.crossConnectPorts) || 0) * (Number(t.ratePerCrossConnectBdt) || 0);
      }
    }
  } catch {
    // ignore
  }

  const totalBdt = Math.round(wholesaleBdt + corporateDiaBdt + darkFiberBdt + colocationBdt);
  return {
    wholesaleBdt: Math.round(wholesaleBdt),
    corporateDiaBdt: Math.round(corporateDiaBdt),
    darkFiberBdt: Math.round(darkFiberBdt),
    colocationBdt: Math.round(colocationBdt),
    totalBdt,
    clientSuggestions: Array.from(suggestions),
  };
}

function formatBdt(val: number): string {
  return `৳${Math.round(val).toLocaleString('en-US')}`;
}

export const IpComplianceVaultModule: React.FC<IpComplianceVaultModuleProps> = ({
  ispProfile,
  companyName,
  onNotify,
}) => {
  const [subnets, setSubnets] = useState<IpSubnetRecord[]>(() => loadSubnets());
  const [liveRevSnapshot, setLiveRevSnapshot] = useState(() => gatherLiveMonthlyRevenue());

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [familyFilter, setFamilyFilter] = useState<'ALL' | 'IPv4' | 'IPv6'>('ALL');
  const [syslogFilter, setSyslogFilter] = useState<'ALL' | SyslogRetentionStatus>('ALL');
  const [liFilter, setLiFilter] = useState<'ALL' | LiMirrorStatus>('ALL');

  // Assign / Edit Subnet Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubnet, setEditingSubnet] = useState<IpSubnetRecord | null>(null);
  const [form, setForm] = useState<SubnetFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // BTRC Revenue Sharing & SOF Calculator State
  const [monthlyBilledRevenueBdt, setMonthlyBilledRevenueBdt] = useState<string>(() =>
    String(Math.max(1500000, gatherLiveMonthlyRevenue().totalBdt))
  );
  const [allowableDeductionsBdt, setAllowableDeductionsBdt] = useState<string>('250000');
  const [btrcRevSharePct, setBtrcRevSharePct] = useState<string>('5.5');
  const [sofPct, setSofPct] = useState<string>('1.0');
  const [vatPct, setVatPct] = useState<string>('5.0');

  const issuerCompany =
    companyName || ispProfile?.companyName || 'Alo Communications Limited (NISP)';

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(subnets));
    } catch {
      // ignore
    }
  }, [subnets]);

  // Compliance KPIs
  const complianceKpi = useMemo(() => {
    const total = subnets.length;
    const ipv4 = subnets.filter((s) => s.ipFamily === 'IPv4').length;
    const ipv6 = total - ipv4;
    const syslogOk = subnets.filter(
      (s) => s.syslogRetentionStatus === 'Compliant (365d Archived)'
    ).length;
    const liOk = subnets.filter((s) => s.liMirroringStatus === 'Active (Mirrored)').length;
    return {
      total,
      ipv4,
      ipv6,
      syslogOk,
      liOk,
      syslogPct: total > 0 ? Math.round((syslogOk / total) * 100) : 100,
      liPct: total > 0 ? Math.round((liOk / total) * 100) : 100,
    };
  }, [subnets]);

  // BTRC Revenue Sharing & SOF Computation
  const btrcCalc = useMemo(() => {
    const gross = Math.max(0, Number(monthlyBilledRevenueBdt) || 0);
    const deductions = Math.min(gross, Math.max(0, Number(allowableDeductionsBdt) || 0));
    const agr = Math.max(0, gross - deductions);
    const revShareRate = Math.max(0, Number(btrcRevSharePct) || 0);
    const sofRate = Math.max(0, Number(sofPct) || 0);
    const vatRate = Math.max(0, Number(vatPct) || 0);

    const btrcShareMonthly = Math.round((agr * revShareRate) / 100);
    const sofMonthly = Math.round((agr * sofRate) / 100);
    const totalBtrcPayableMonthly = btrcShareMonthly + sofMonthly;
    const vatMonthly = Math.round((gross * vatRate) / 100);
    const netRetainedMonthly = Math.max(0, gross - totalBtrcPayableMonthly);

    return {
      gross,
      deductions,
      agr,
      revShareRate,
      sofRate,
      vatRate,
      btrcShareMonthly,
      sofMonthly,
      totalBtrcPayableMonthly,
      totalBtrcPayableAnnual: totalBtrcPayableMonthly * 12,
      vatMonthly,
      netRetainedMonthly,
    };
  }, [monthlyBilledRevenueBdt, allowableDeductionsBdt, btrcRevSharePct, sofPct, vatPct]);

  const filteredSubnets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subnets.filter((s) => {
      if (familyFilter !== 'ALL' && s.ipFamily !== familyFilter) return false;
      if (syslogFilter !== 'ALL' && s.syslogRetentionStatus !== syslogFilter) return false;
      if (liFilter !== 'ALL' && s.liMirroringStatus !== liFilter) return false;
      if (!q) return true;
      return `${s.cidrBlock} ${s.assignedClient} ${s.popRouter} ${s.notes} ${s.assignmentDate}`
        .toLowerCase()
        .includes(q);
    });
  }, [subnets, searchQuery, familyFilter, syslogFilter, liFilter]);

  function openAssignModal() {
    setEditingSubnet(null);
    setForm({
      ...EMPTY_FORM,
      assignmentDate: new Date().toISOString().slice(0, 10),
    });
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(record: IpSubnetRecord) {
    setEditingSubnet(record);
    setForm({
      cidrBlock: record.cidrBlock,
      assignedClient: record.assignedClient,
      assignmentDate: record.assignmentDate,
      syslogRetentionStatus: record.syslogRetentionStatus,
      liMirroringStatus: record.liMirroringStatus,
      popRouter: record.popRouter,
      notes: record.notes,
    });
    setFormError(null);
    setModalOpen(true);
  }

  function handleSaveSubnet(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const cidr = form.cidrBlock.trim();
    const client = form.assignedClient.trim();
    if (!cidr || !cidr.includes('/')) {
      setFormError('Enter a valid IPv4 or IPv6 CIDR block (e.g. 103.145.122.0/24 or 2401:e840::/48).');
      return;
    }
    if (!client) {
      setFormError('Assigned Client / Sub-ISP name is required.');
      return;
    }

    const family = detectIpFamily(cidr);
    const nowIso = new Date().toISOString();

    if (editingSubnet) {
      setSubnets((prev) =>
        prev.map((s) =>
          s.id === editingSubnet.id
            ? {
                ...s,
                cidrBlock: cidr,
                ipFamily: family,
                assignedClient: client,
                assignmentDate: form.assignmentDate || s.assignmentDate,
                syslogRetentionStatus: form.syslogRetentionStatus,
                liMirroringStatus: form.liMirroringStatus,
                popRouter: form.popRouter.trim() || 'Core-BNG-01',
                notes: form.notes.trim(),
                updatedAt: nowIso,
              }
            : s
        )
      );
      onNotify?.(`Updated IP subnet compliance record for ${cidr}.`, 'success');
    } else {
      const created: IpSubnetRecord = {
        id: `ip-${Date.now()}`,
        cidrBlock: cidr,
        ipFamily: family,
        assignedClient: client,
        assignmentDate: form.assignmentDate || new Date().toISOString().slice(0, 10),
        syslogRetentionStatus: form.syslogRetentionStatus,
        liMirroringStatus: form.liMirroringStatus,
        popRouter: form.popRouter.trim() || 'Core-BNG-01',
        notes: form.notes.trim(),
        updatedAt: nowIso,
      };
      setSubnets((prev) => [created, ...prev]);
      onNotify?.(`Assigned ${cidr} (${family}) to ${client} in BTRC Vault.`, 'success');
    }

    setModalOpen(false);
    setEditingSubnet(null);
  }

  function handleSyncLiveRevenue() {
    const snap = gatherLiveMonthlyRevenue();
    setLiveRevSnapshot(snap);
    if (snap.totalBdt > 0) {
      setMonthlyBilledRevenueBdt(String(snap.totalBdt));
      onNotify?.(
        `Synced total monthly billed revenue (${formatBdt(snap.totalBdt)}) from Wholesale, Corporate DIA, Dark Fiber & Colocation modules.`,
        'success'
      );
    }
  }

  function handleDelete(id: string) {
    const target = subnets.find((s) => s.id === id);
    setSubnets((prev) => prev.filter((s) => s.id !== id));
    setConfirmDeleteId(null);
    if (target) onNotify?.(`Removed subnet ${target.cidrBlock} from compliance vault.`, 'success');
  }

  function handleExportCsv() {
    const headers = [
      'CIDR Block',
      'IP Family',
      'Subnet Capacity',
      'Assigned Client / Sub-ISP',
      'Assignment Date',
      'Syslog / NAT 1-Year Retention',
      'Lawful Interception (LI) Mirroring',
      'PoP / Gateway Router',
      'Compliance Notes',
    ];
    const rows = filteredSubnets.map((s) =>
      [
        s.cidrBlock,
        s.ipFamily,
        estimateSubnetSizeLabel(s.cidrBlock),
        s.assignedClient,
        s.assignmentDate,
        s.syslogRetentionStatus,
        s.liMirroringStatus,
        s.popRouter,
        s.notes,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BTRC_IP_Compliance_Vault_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify?.(`Exported ${filteredSubnets.length} IP compliance records to CSV.`, 'success');
  }

  function handleDownloadBtrcReportPdf() {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const today = new Date().toISOString().slice(0, 10);

    doc.setFillColor(12, 22, 42);
    doc.rect(0, 0, 210, 28, 'F');
    doc.setDrawColor(6, 182, 212);
    doc.setLineWidth(0.9);
    doc.line(0, 28, 210, 28);

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.text(issuerCompany.toUpperCase(), 15, 12);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(186, 230, 253);
    doc.text(`BTRC Regulatory Compliance, IP Allocation & Revenue Sharing Statement   |   Date: ${today}`, 15, 21);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('1. BTRC Revenue Sharing & Social Obligation Fund (SOF) Computation', 15, 39);

    autoTable(doc, {
      startY: 43,
      margin: { left: 15, right: 15 },
      head: [['Regulatory Line Item', 'Rate / Basis', 'Monthly (BDT)', 'Annualized (BDT)']],
      body: [
        [
          'Total Monthly Billed Revenue (Gross)',
          '100%',
          btrcCalc.gross.toLocaleString('en-US'),
          (btrcCalc.gross * 12).toLocaleString('en-US'),
        ],
        [
          'Allowable Bandwidth / NTTN Pass-Through Deduction',
          'Verified Cost',
          btrcCalc.deductions.toLocaleString('en-US'),
          (btrcCalc.deductions * 12).toLocaleString('en-US'),
        ],
        [
          'Adjusted Gross Revenue (AGR)',
          'Gross - Deductions',
          btrcCalc.agr.toLocaleString('en-US'),
          (btrcCalc.agr * 12).toLocaleString('en-US'),
        ],
        [
          'BTRC Revenue Sharing Contribution',
          `${btrcCalc.revShareRate}% of AGR`,
          btrcCalc.btrcShareMonthly.toLocaleString('en-US'),
          (btrcCalc.btrcShareMonthly * 12).toLocaleString('en-US'),
        ],
        [
          'Social Obligation Fund (SOF)',
          `${btrcCalc.sofRate}% of AGR`,
          btrcCalc.sofMonthly.toLocaleString('en-US'),
          (btrcCalc.sofMonthly * 12).toLocaleString('en-US'),
        ],
        [
          'TOTAL BTRC STATUTORY PAYABLE (REV SHARE + SOF)',
          `${(btrcCalc.revShareRate + btrcCalc.sofRate).toFixed(2)}% of AGR`,
          btrcCalc.totalBtrcPayableMonthly.toLocaleString('en-US'),
          btrcCalc.totalBtrcPayableAnnual.toLocaleString('en-US'),
        ],
        [
          'NBR VAT Estimate (Broadband / Data Services)',
          `${btrcCalc.vatRate}% of Gross`,
          btrcCalc.vatMonthly.toLocaleString('en-US'),
          (btrcCalc.vatMonthly * 12).toLocaleString('en-US'),
        ],
      ],
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index === 5) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [240, 253, 250];
        }
      },
      theme: 'grid',
    });

    const afterRevY =
      (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY
        ? (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9
        : 120;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('2. IPv4 / IPv6 Subnet Registry, Syslog/NAT 1-Year Retention & LI Mirroring', 15, afterRevY);

    autoTable(doc, {
      startY: afterRevY + 4,
      margin: { left: 15, right: 15 },
      head: [['CIDR Block', 'Assigned Client / Sub-ISP', 'Date', 'Syslog/NAT 1-Yr', 'LI Mirroring']],
      body: subnets.map((s) => [
        s.cidrBlock,
        s.assignedClient,
        s.assignmentDate,
        s.syslogRetentionStatus,
        s.liMirroringStatus,
      ]),
      headStyles: { fillColor: [8, 145, 178], textColor: [255, 255, 255], fontSize: 8 },
      bodyStyles: { fontSize: 7.5, textColor: [15, 23, 42] },
      theme: 'grid',
    });

    const fileName = `BTRC_Compliance_SOF_Return_${today}.pdf`;
    doc.save(fileName);
    onNotify?.(`Downloaded BTRC Compliance & SOF Return PDF (${fileName}).`, 'success');
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="neu-obsidian-frame rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-cyan-400">
              <Lock className="h-3.5 w-3.5" />
              <span>Regulatory IP Registry &amp; Statutory Billing · /ip-compliance</span>
            </div>
            <h2 className="mt-1 font-display text-lg font-bold text-slate-100">
              IP Allocation &amp; BTRC Compliance Vault
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Audit IPv4/IPv6 CIDR assignments, 1-year Syslog/NAT IPDR retention, Lawful Interception (LI) mirroring readiness, and compute BTRC Revenue Sharing &amp; SOF liabilities.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-cyan-400" />
              <span>Export IP CSV</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadBtrcReportPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>BTRC Return PDF</span>
            </button>
            <button
              type="button"
              onClick={openAssignModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+ Assign IP Subnet</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Assigned Subnets</span>
            <Globe className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {complianceKpi.total} Blocks
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            {complianceKpi.ipv4} IPv4 · {complianceKpi.ipv6} IPv6
          </div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Syslog / NAT 1-Yr Retention</span>
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              complianceKpi.syslogPct === 100 ? 'text-emerald-300' : 'text-amber-300'
            }`}
          >
            {complianceKpi.syslogPct}%
          </div>
          <div className="mt-1 text-xs text-slate-400 tabular-nums">
            {complianceKpi.syslogOk} / {complianceKpi.total} subnets 365d archived
          </div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>LI Mirroring Coverage</span>
            <ShieldAlert className="h-4 w-4 text-sky-400" />
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              complianceKpi.liPct === 100 ? 'text-emerald-300' : 'text-amber-300'
            }`}
          >
            {complianceKpi.liPct}%
          </div>
          <div className="mt-1 text-xs text-slate-400 tabular-nums">
            {complianceKpi.liOk} / {complianceKpi.total} blocks actively mirrored
          </div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>BTRC Rev Share + SOF</span>
            <Calculator className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            {formatBdt(btrcCalc.totalBtrcPayableMonthly)}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            Monthly ({(btrcCalc.revShareRate + btrcCalc.sofRate).toFixed(1)}% of AGR)
          </div>
        </div>
      </div>

      {/* BTRC Revenue Sharing & SOF Calculator */}
      <div className="noc-card rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-amber-400" />
              <h3 className="font-display text-sm font-bold text-slate-100">
                BTRC Revenue Sharing &amp; Social Obligation Fund (SOF) Calculator
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Compute monthly &amp; annualized BTRC Revenue Share, SOF contribution, and NBR VAT based on total monthly billed revenue and allowable pass-through deductions.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSyncLiveRevenue}
            className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:text-white cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5 text-emerald-400" />
            <span>Sync Live Billed Revenue ({formatBdt(liveRevSnapshot.totalBdt)})</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-300">
              Total Monthly Billed Revenue (BDT)
            </label>
            <input
              type="number"
              min="0"
              step="1000"
              value={monthlyBilledRevenueBdt}
              onChange={(e) => setMonthlyBilledRevenueBdt(e.target.value)}
              className="w-full rounded-lg border border-cyan-500/40 bg-[#080e1c] px-3 py-2 font-mono text-xs font-bold text-cyan-200 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-300">
              Allowable IIG/NTTN Deduction (BDT)
            </label>
            <input
              type="number"
              min="0"
              step="1000"
              value={allowableDeductionsBdt}
              onChange={(e) => setAllowableDeductionsBdt(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-300">
              BTRC Revenue Sharing (%)
            </label>
            <input
              type="number"
              min="0"
              max="30"
              step="0.1"
              value={btrcRevSharePct}
              onChange={(e) => setBtrcRevSharePct(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-amber-300 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-300">
              SOF Contribution (%)
            </label>
            <input
              type="number"
              min="0"
              max="10"
              step="0.1"
              value={sofPct}
              onChange={(e) => setSofPct(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-amber-300 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-300">
              Broadband / Data VAT (%)
            </label>
            <input
              type="number"
              min="0"
              max="25"
              step="0.5"
              value={vatPct}
              onChange={(e) => setVatPct(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Computed Output Strip */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 font-mono tabular-nums">
          <div className="rounded-lg border border-slate-800 bg-[#080e1c] p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Adjusted Gross Rev (AGR)
            </div>
            <div className="mt-1 text-base font-bold text-slate-100">
              {formatBdt(btrcCalc.agr)}
            </div>
            <div className="mt-0.5 text-[10px] text-slate-500">Monthly taxable base</div>
          </div>

          <div className="rounded-lg border border-amber-500/30 bg-[#080e1c] p-3">
            <div className="text-[10px] uppercase tracking-wider text-amber-300">
              BTRC Rev Share ({btrcCalc.revShareRate}%)
            </div>
            <div className="mt-1 text-base font-bold text-amber-300">
              {formatBdt(btrcCalc.btrcShareMonthly)}
            </div>
            <div className="mt-0.5 text-[10px] text-slate-400">
              Yr: {formatBdt(btrcCalc.btrcShareMonthly * 12)}
            </div>
          </div>

          <div className="rounded-lg border border-sky-500/30 bg-[#080e1c] p-3">
            <div className="text-[10px] uppercase tracking-wider text-sky-300">
              SOF Fund ({btrcCalc.sofRate}%)
            </div>
            <div className="mt-1 text-base font-bold text-sky-300">
              {formatBdt(btrcCalc.sofMonthly)}
            </div>
            <div className="mt-0.5 text-[10px] text-slate-400">
              Yr: {formatBdt(btrcCalc.sofMonthly * 12)}
            </div>
          </div>

          <div className="rounded-lg border border-rose-500/35 bg-rose-950/20 p-3">
            <div className="text-[10px] uppercase tracking-wider text-rose-300">
              Total BTRC Payable
            </div>
            <div className="mt-1 text-base font-bold text-rose-300">
              {formatBdt(btrcCalc.totalBtrcPayableMonthly)}
            </div>
            <div className="mt-0.5 text-[10px] text-rose-200/70">
              Yr: {formatBdt(btrcCalc.totalBtrcPayableAnnual)}
            </div>
          </div>

          <div className="rounded-lg border border-emerald-500/35 bg-emerald-950/20 p-3">
            <div className="text-[10px] uppercase tracking-wider text-emerald-300">
              Net Retained (Excl. VAT)
            </div>
            <div className="mt-1 text-base font-bold text-emerald-300">
              {formatBdt(btrcCalc.netRetainedMonthly)}
            </div>
            <div className="mt-0.5 text-[10px] text-slate-400">
              NBR VAT: {formatBdt(btrcCalc.vatMonthly)}/mo
            </div>
          </div>
        </div>
      </div>

      {/* IP Allocation & Compliance Registry Table */}
      <div className="noc-card rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="relative min-w-[260px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search CIDR block, client/Sub-ISP, PoP router, notes..."
              className="w-full rounded-lg border border-slate-700/80 bg-[#080e1c] py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={familyFilter}
              onChange={(e) => setFamilyFilter(e.target.value as 'ALL' | 'IPv4' | 'IPv6')}
              className="rounded-lg border border-slate-700/80 bg-[#080e1c] px-2.5 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="ALL">All Families</option>
              <option value="IPv4">IPv4 Only</option>
              <option value="IPv6">IPv6 Only</option>
            </select>

            <select
              value={syslogFilter}
              onChange={(e) =>
                setSyslogFilter(e.target.value as 'ALL' | SyslogRetentionStatus)
              }
              className="rounded-lg border border-slate-700/80 bg-[#080e1c] px-2.5 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="ALL">All Syslog/NAT Status</option>
              <option value="Compliant (365d Archived)">Compliant (365d Archived)</option>
              <option value="Pending Verification">Pending Verification</option>
              <option value="Non-Compliant">Non-Compliant</option>
            </select>

            <select
              value={liFilter}
              onChange={(e) => setLiFilter(e.target.value as 'ALL' | LiMirrorStatus)}
              className="rounded-lg border border-slate-700/80 bg-[#080e1c] px-2.5 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="ALL">All LI Mirror Status</option>
              <option value="Active (Mirrored)">Active (Mirrored)</option>
              <option value="Pending Cutover">Pending Cutover</option>
              <option value="Not Configured">Not Configured</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">IPv4 / IPv6 CIDR Block</th>
                <th className="py-2.5 px-3">Assigned Client / Sub-ISP</th>
                <th className="py-2.5 px-3">Assignment Date</th>
                <th className="py-2.5 px-3">Syslog / NAT 1-Yr Retention</th>
                <th className="py-2.5 px-3">Lawful Interception (LI)</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredSubnets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    No IP allocation records match the current filters.
                  </td>
                </tr>
              ) : (
                filteredSubnets.map((rec) => (
                  <tr key={rec.id} className="transition-colors hover:bg-slate-800/30">
                    <td className="py-3.5 pr-3 align-top font-mono">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-cyan-300">{rec.cidrBlock}</span>
                        <span className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                          {rec.ipFamily}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-500">
                        {estimateSubnetSizeLabel(rec.cidrBlock)} · {rec.popRouter}
                      </div>
                    </td>

                    <td className="py-3.5 px-3 align-top">
                      <div className="font-semibold text-slate-100">{rec.assignedClient}</div>
                      {rec.notes && (
                        <div className="mt-0.5 text-[11px] text-slate-400">{rec.notes}</div>
                      )}
                    </td>

                    <td className="py-3.5 px-3 align-top font-mono text-[11px] text-slate-300 whitespace-nowrap">
                      {rec.assignmentDate}
                    </td>

                    <td className="py-3.5 px-3 align-top whitespace-nowrap">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                          rec.syslogRetentionStatus === 'Compliant (365d Archived)'
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : rec.syslogRetentionStatus === 'Pending Verification'
                              ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                              : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {rec.syslogRetentionStatus}
                      </span>
                    </td>

                    <td className="py-3.5 px-3 align-top whitespace-nowrap">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                          rec.liMirroringStatus === 'Active (Mirrored)'
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : rec.liMirroringStatus === 'Pending Cutover'
                              ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                              : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {rec.liMirroringStatus}
                      </span>
                    </td>

                    <td className="py-3.5 pl-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(rec)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-500/50 cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                        {confirmDeleteId === rec.id ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(rec.id)}
                            className="rounded-md bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-rose-500 cursor-pointer"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rec.id)}
                            className="rounded-md border border-slate-700 bg-slate-800/80 p-1.5 text-slate-400 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assign / Edit IP Subnet Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl rounded-2xl border border-slate-700/80 bg-[#0b1222] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-cyan-400">
                  <Lock className="h-3.5 w-3.5" />
                  <span>IP Allocation &amp; BTRC Vault Assignment</span>
                </div>
                <h3 className="mt-0.5 font-display text-base font-bold text-slate-100">
                  {editingSubnet
                    ? `Edit Subnet — ${editingSubnet.cidrBlock}`
                    : '+ Assign IP Subnet'}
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

            <form onSubmit={handleSaveSubnet} className="mt-5 space-y-4">
              {formError && (
                <div className="rounded-lg border border-rose-500/50 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    IPv4 / IPv6 CIDR Block *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.cidrBlock}
                    onChange={(e) => setForm((f) => ({ ...f, cidrBlock: e.target.value }))}
                    placeholder="e.g. 103.145.125.0/24 or 2401:e840:200::/48"
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-cyan-200 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Assignment Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.assignmentDate}
                    onChange={(e) => setForm((f) => ({ ...f, assignmentDate: e.target.value }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Assigned Client / Sub-ISP *
                  </label>
                  <input
                    type="text"
                    list="ip-compliance-clients"
                    required
                    value={form.assignedClient}
                    onChange={(e) => setForm((f) => ({ ...f, assignedClient: e.target.value }))}
                    placeholder="e.g. DeltaWave Broadband Ltd. (AS139880)"
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                  <datalist id="ip-compliance-clients">
                    {liveRevSnapshot.clientSuggestions.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Syslog / NAT 1-Year Retention Status
                  </label>
                  <select
                    value={form.syslogRetentionStatus}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        syslogRetentionStatus: e.target.value as SyslogRetentionStatus,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="Compliant (365d Archived)">Compliant (365d Archived)</option>
                    <option value="Pending Verification">Pending Verification</option>
                    <option value="Non-Compliant">Non-Compliant</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Lawful Interception (LI) Mirroring Status
                  </label>
                  <select
                    value={form.liMirroringStatus}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        liMirroringStatus: e.target.value as LiMirrorStatus,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="Active (Mirrored)">Active (Mirrored)</option>
                    <option value="Pending Cutover">Pending Cutover</option>
                    <option value="Not Configured">Not Configured</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Gateway PoP / BNG Router
                  </label>
                  <input
                    type="text"
                    value={form.popRouter}
                    onChange={(e) => setForm((f) => ({ ...f, popRouter: e.target.value }))}
                    placeholder="e.g. Core-BNG-Dhaka-01"
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    RPKI / IRR / Audit Notes
                  </label>
                  <input
                    type="text"
                    value={form.notes}
                    onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                    placeholder="e.g. APNIC PA block · ROA Valid"
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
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
                  <span>{editingSubnet ? 'Save Compliance Record' : 'Assign IP Subnet'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

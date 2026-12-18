import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlertTriangle,
  ArrowRight,
  Cable,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  Edit3,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  Radio,
  Search,
  Trash2,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { IspProfile, PopStation } from '../types';

export type DispatchSeverity = 'P1 Critical Backbone' | 'P2 Distribution Ring' | 'P3 Drop / TJ Box';
export type DispatchStage =
  | 'Reported'
  | 'Team Dispatched'
  | 'On-Site Splicing'
  | 'OTDR Verified'
  | 'Restored';

export type DispatchTab = 'board' | 'crews' | 'materials';

export interface MaterialUsageItem {
  id: string;
  itemName: string;
  quantity: number;
  unit: string;
  unitCostBdt: number;
}

export interface FiberCutJob {
  id: string;
  jobCode: string;
  title: string;
  severity: DispatchSeverity;
  stage: DispatchStage;
  popZone: string;
  tjBoxLocation: string;
  gpsCoords: string;
  otdrDistanceKm: number;
  cableCoreCount: 12 | 24 | 48 | 96;
  rootCause: string;
  impactedRetailUsers: number;
  impactedCorporateLinks: number;
  assignedCrewName: string;
  assignedCrewPhone: string;
  slaTargetMinutes: number;
  elapsedMinutes: number;
  preFixStatus: string;
  postSpliceLossDb: number | null;
  postSpliceRxDbm: number | null;
  materials: MaterialUsageItem[];
  reportedAt: string;
  restoredAt?: string;
  notes: string;
}

export interface SplicingCrew {
  id: string;
  name: string;
  leadTechnician: string;
  phone: string;
  zone: string;
  splicerKit: string;
  status: 'Available' | 'On Fiber Cut' | 'Standby';
  jobsCompleted: number;
  avgMttrMinutes: number;
}

interface DispatchPersistedState {
  jobs: FiberCutJob[];
  crews: SplicingCrew[];
}

interface FiberCutDispatchModuleProps {
  popStations?: PopStation[];
  ispProfile?: IspProfile;
  companyName?: string;
  onNotify?: (msg: string, tone?: 'success' | 'error') => void;
}

const STORAGE_KEY = 'fibercore_fiber_cut_dispatch_v1';

const DISPATCH_STAGES: DispatchStage[] = [
  'Reported',
  'Team Dispatched',
  'On-Site Splicing',
  'OTDR Verified',
  'Restored',
];

const SEVERITIES: DispatchSeverity[] = [
  'P1 Critical Backbone',
  'P2 Distribution Ring',
  'P3 Drop / TJ Box',
];

const FIBER_CUT_CAUSES = [
  'DESCO / DPDC Overhead Pole Work',
  'City Corporation Road Excavation / JCB',
  'Heavy Truck / Container Cable Snag',
  'Storm / Tree Branch Collapse',
  'Rodent Bite Inside Underground Duct',
  'Unauthorized Fiber Cut / Vandalism',
];

const MATERIAL_PRESETS: Array<{ itemName: string; unit: string; unitCostBdt: number }> = [
  { itemName: '48-Core Single-Mode G.652D Fiber Cable', unit: 'meters', unitCostBdt: 68 },
  { itemName: '24-Core Single-Mode Fiber Cable', unit: 'meters', unitCostBdt: 44 },
  { itemName: '12-Core Overhead Drop Fiber Cable', unit: 'meters', unitCostBdt: 26 },
  { itemName: 'Heat-Shrink Fusion Splice Sleeves (60mm)', unit: 'pcs', unitCostBdt: 6 },
  { itemName: 'Dome Optical TJ Enclosure Box (48C IP68)', unit: 'pcs', unitCostBdt: 1450 },
  { itemName: 'SC/APC-SC/APC Patch Cord (3m)', unit: 'pcs', unitCostBdt: 130 },
];

function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-BD')}`;
}

function totalMaterialCost(items: MaterialUsageItem[]): number {
  return items.reduce((sum, i) => sum + i.quantity * i.unitCostBdt, 0);
}

function createInitialState(): DispatchPersistedState {
  const now = new Date();
  const nowIso = now.toISOString();
  const oneHourAgo = new Date(now.getTime() - 54 * 60 * 1000).toISOString();
  const threeHoursAgo = new Date(now.getTime() - 190 * 60 * 1000).toISOString();
  const yesterday = new Date(now.getTime() - 22 * 60 * 60 * 1000).toISOString();

  return {
    crews: [
      {
        id: 'crew-01',
        name: 'Alpha Splicing Van-01 (North Dhaka)',
        leadTechnician: 'Engr. Rafiqul Islam',
        phone: '01712-884120',
        zone: 'Uttara, Tongi & Airport',
        splicerKit: 'Fujikura 90S+ · EXFO MaxTester 730C OTDR',
        status: 'On Fiber Cut',
        jobsCompleted: 42,
        avgMttrMinutes: 78,
      },
      {
        id: 'crew-02',
        name: 'Bravo Rapid Bike Team (Mirpur / Dhanmondi)',
        leadTechnician: 'Md. Rubel Mia',
        phone: '01817-332910',
        zone: 'Mirpur, Mohammadpur & Dhanmondi',
        splicerKit: 'Sumitomo T-72C · Noyes M210 OTDR',
        status: 'On Fiber Cut',
        jobsCompleted: 64,
        avgMttrMinutes: 66,
      },
      {
        id: 'crew-03',
        name: 'Gamma Core Backbone Crew (Motijheel / Gulshan)',
        leadTechnician: 'Shafiqur Rahman',
        phone: '01911-502344',
        zone: 'Mohakhali, Gulshan, Banani & Motijheel',
        splicerKit: 'Fujikura 88S · Viavi SmartOTDR 100B',
        status: 'Available',
        jobsCompleted: 51,
        avgMttrMinutes: 71,
      },
      {
        id: 'crew-04',
        name: 'Delta Regional Support (Gazipur / Savar)',
        leadTechnician: 'Tariqul Hasan',
        phone: '01755-649012',
        zone: 'Gazipur Chowrasta, Konabari & Savar',
        splicerKit: 'INNO View 7 · Grandway FHO5000 OTDR',
        status: 'Standby',
        jobsCompleted: 29,
        avgMttrMinutes: 94,
      },
    ],
    jobs: [
      {
        id: 'job-01',
        jobCode: 'FC-EMG-4091',
        title: 'Uttara Sector-7 → Tongi Station Rd 48C Trunk Cut',
        severity: 'P1 Critical Backbone',
        stage: 'On-Site Splicing',
        popZone: 'Uttara Sector-7 POP',
        tjBoxLocation: 'TJ-UTT-18 (Azampur Bus Stand Pole #42)',
        gpsCoords: '23.8682, 90.4004',
        otdrDistanceKm: 2.38,
        cableCoreCount: 48,
        rootCause: 'Heavy Truck / Container Cable Snag',
        impactedRetailUsers: 412,
        impactedCorporateLinks: 6,
        assignedCrewName: 'Alpha Splicing Van-01 (North Dhaka)',
        assignedCrewPhone: '01712-884120',
        slaTargetMinutes: 90,
        elapsedMinutes: 54,
        preFixStatus: 'LOS (Rx -40.0 dBm · Complete Break @ 2.38 km)',
        postSpliceLossDb: null,
        postSpliceRxDbm: null,
        materials: [
          {
            id: 'mat-1',
            itemName: '48-Core Single-Mode G.652D Fiber Cable',
            quantity: 140,
            unit: 'meters',
            unitCostBdt: 68,
          },
          {
            id: 'mat-2',
            itemName: 'Heat-Shrink Fusion Splice Sleeves (60mm)',
            quantity: 48,
            unit: 'pcs',
            unitCostBdt: 6,
          },
          {
            id: 'mat-3',
            itemName: 'Dome Optical TJ Enclosure Box (48C IP68)',
            quantity: 1,
            unit: 'pcs',
            unitCostBdt: 1450,
          },
        ],
        reportedAt: oneHourAgo,
        notes: 'Core 1–12 priority corporate DIA & OLT uplink cores spliced first.',
      },
      {
        id: 'job-02',
        jobCode: 'FC-EMG-4092',
        title: 'Mirpur-10 Roundabout 24C Distribution Loop Damage',
        severity: 'P2 Distribution Ring',
        stage: 'Team Dispatched',
        popZone: 'Mirpur-10 Core POP',
        tjBoxLocation: 'TJ-MRP-09 (Senpara Parbata Lane 4)',
        gpsCoords: '23.8069, 90.3687',
        otdrDistanceKm: 1.15,
        cableCoreCount: 24,
        rootCause: 'DESCO / DPDC Overhead Pole Work',
        impactedRetailUsers: 138,
        impactedCorporateLinks: 1,
        assignedCrewName: 'Bravo Rapid Bike Team (Mirpur / Dhanmondi)',
        assignedCrewPhone: '01817-332910',
        slaTargetMinutes: 120,
        elapsedMinutes: 27,
        preFixStatus: 'High Attenuation (-31.4 dBm Macro-Bend / Partial Cut)',
        postSpliceLossDb: null,
        postSpliceRxDbm: null,
        materials: [
          {
            id: 'mat-4',
            itemName: '24-Core Single-Mode Fiber Cable',
            quantity: 65,
            unit: 'meters',
            unitCostBdt: 44,
          },
        ],
        reportedAt: nowIso,
        notes: 'DESCO clearance obtained; splicing van arrived at pole.',
      },
      {
        id: 'job-03',
        jobCode: 'FC-EMG-4088',
        title: 'Mohakhali DOHS Underground Duct 48C Ring Restoration',
        severity: 'P1 Critical Backbone',
        stage: 'Restored',
        popZone: 'Mohakhali Core POP-01',
        tjBoxLocation: 'TJ-MHK-04 (DOHS Main Gate Manhole #2)',
        gpsCoords: '23.7821, 90.3948',
        otdrDistanceKm: 0.84,
        cableCoreCount: 48,
        rootCause: 'City Corporation Road Excavation / JCB',
        impactedRetailUsers: 285,
        impactedCorporateLinks: 4,
        assignedCrewName: 'Gamma Core Backbone Crew (Motijheel / Gulshan)',
        assignedCrewPhone: '01911-502344',
        slaTargetMinutes: 90,
        elapsedMinutes: 74,
        preFixStatus: 'LOS (Complete Cut @ 840m)',
        postSpliceLossDb: 0.06,
        postSpliceRxDbm: -17.8,
        materials: [
          {
            id: 'mat-5',
            itemName: '48-Core Single-Mode G.652D Fiber Cable',
            quantity: 95,
            unit: 'meters',
            unitCostBdt: 68,
          },
          {
            id: 'mat-6',
            itemName: 'Heat-Shrink Fusion Splice Sleeves (60mm)',
            quantity: 48,
            unit: 'pcs',
            unitCostBdt: 6,
          },
        ],
        reportedAt: yesterday,
        restoredAt: threeHoursAgo,
        notes: 'All 48 cores tested via 1550nm OTDR trace; average splice loss 0.06 dB.',
      },
    ],
  };
}

function loadState(): DispatchPersistedState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<DispatchPersistedState>;
    if (!Array.isArray(parsed.jobs)) return createInitialState();
    return {
      jobs: parsed.jobs,
      crews: Array.isArray(parsed.crews) ? parsed.crews : createInitialState().crews,
    };
  } catch {
    return createInitialState();
  }
}

export const FiberCutDispatchModule: React.FC<FiberCutDispatchModuleProps> = ({
  popStations = [],
  ispProfile,
  companyName,
  onNotify,
}) => {
  const brandName = companyName || ispProfile?.companyName || 'Alo Communications';
  const [state, setState] = useState<DispatchPersistedState>(() => loadState());
  const [activeTab, setActiveTab] = useState<DispatchTab>('board');

  // Board filters
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<DispatchSeverity | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'RESTORED'>('ALL');

  // Log / Edit Fiber Cut Modal
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<FiberCutJob | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formSeverity, setFormSeverity] = useState<DispatchSeverity>('P1 Critical Backbone');
  const [formPopZone, setFormPopZone] = useState('Mohakhali Core POP-01');
  const [formTjBox, setFormTjBox] = useState('');
  const [formGps, setFormGps] = useState('23.8103, 90.4125');
  const [formOtdrKm, setFormOtdrKm] = useState('1.45');
  const [formCoreCount, setFormCoreCount] = useState<12 | 24 | 48 | 96>(48);
  const [formCause, setFormCause] = useState(FIBER_CUT_CAUSES[0]);
  const [formRetailImpacted, setFormRetailImpacted] = useState('120');
  const [formCorpImpacted, setFormCorpImpacted] = useState('2');
  const [formCrewName, setFormCrewName] = useState('');
  const [formSlaMins, setFormSlaMins] = useState('90');
  const [formPreFix, setFormPreFix] = useState('LOS (Rx -40.0 dBm)');
  const [formNotes, setFormNotes] = useState('');

  // Field Job Sheet & OTDR Verification Modal
  const [sheetJobId, setSheetJobId] = useState<string | null>(null);
  const [otdrLossInput, setOtdrLossInput] = useState('0.08');
  const [otdrRxInput, setOtdrRxInput] = useState('-18.4');
  const [matPresetIdx, setMatPresetIdx] = useState('0');
  const [matQty, setMatQty] = useState('50');

  // Outage SMS / WhatsApp Blast Modal
  const [smsJob, setSmsJob] = useState<FiberCutJob | null>(null);
  const [smsType, setSmsType] = useState<'outage' | 'restored'>('outage');
  const [smsLang, setSmsLang] = useState<'bn' | 'en'>('bn');
  const [smsEtaMins, setSmsEtaMins] = useState('45');
  const [copiedSms, setCopiedSms] = useState(false);

  // Add Crew Modal
  const [crewModalOpen, setCrewModalOpen] = useState(false);
  const [crewName, setCrewName] = useState('');
  const [crewLead, setCrewLead] = useState('');
  const [crewPhone, setCrewPhone] = useState('');
  const [crewZone, setCrewZone] = useState('');
  const [crewKit, setCrewKit] = useState('Fujikura 90S+ · EXFO OTDR');

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  const popOptions = useMemo(() => {
    const names = new Set<string>([
      'Mohakhali Core POP-01',
      'Uttara Sector-7 POP',
      'Mirpur-10 Core POP',
      'Motijheel Commercial POP',
      'Gazipur Industrial POP',
    ]);
    popStations.forEach((p) => {
      if (p.name) names.add(p.name);
    });
    return Array.from(names);
  }, [popStations]);

  const sheetJob = useMemo(
    () => state.jobs.find((j) => j.id === sheetJobId) || null,
    [state.jobs, sheetJobId]
  );

  const metrics = useMemo(() => {
    const activeJobs = state.jobs.filter((j) => j.stage !== 'Restored');
    const restoredJobs = state.jobs.filter((j) => j.stage === 'Restored');
    const activeRetailImpacted = activeJobs.reduce((s, j) => s + j.impactedRetailUsers, 0);
    const activeCorpImpacted = activeJobs.reduce((s, j) => s + j.impactedCorporateLinks, 0);
    const avgMttr =
      restoredJobs.length > 0
        ? Math.round(
            restoredJobs.reduce((s, j) => s + j.elapsedMinutes, 0) / restoredJobs.length
          )
        : 74;
    const totalCableMeters = state.jobs.reduce(
      (sum, j) =>
        sum +
        j.materials
          .filter((m) => m.unit === 'meters')
          .reduce((mSum, m) => mSum + m.quantity, 0),
      0
    );
    const totalMaterialSpend = state.jobs.reduce((sum, j) => sum + totalMaterialCost(j.materials), 0);

    return {
      activeCount: activeJobs.length,
      p1Count: activeJobs.filter((j) => j.severity === 'P1 Critical Backbone').length,
      activeRetailImpacted,
      activeCorpImpacted,
      avgMttr,
      totalCableMeters,
      totalMaterialSpend,
    };
  }, [state.jobs]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.jobs.filter((j) => {
      if (severityFilter !== 'ALL' && j.severity !== severityFilter) return false;
      if (statusFilter === 'ACTIVE' && j.stage === 'Restored') return false;
      if (statusFilter === 'RESTORED' && j.stage !== 'Restored') return false;
      if (q) {
        const hay =
          `${j.jobCode} ${j.title} ${j.popZone} ${j.tjBoxLocation} ${j.rootCause} ${j.assignedCrewName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.jobs, searchQuery, severityFilter, statusFilter]);

  const openNewJobModal = () => {
    setEditingJob(null);
    setFormTitle('');
    setFormSeverity('P1 Critical Backbone');
    setFormPopZone(popOptions[0] || 'Mohakhali Core POP-01');
    setFormTjBox('');
    setFormGps('23.8103, 90.4125');
    setFormOtdrKm('1.45');
    setFormCoreCount(48);
    setFormCause(FIBER_CUT_CAUSES[0]);
    setFormRetailImpacted('120');
    setFormCorpImpacted('2');
    setFormCrewName(state.crews[0]?.name || 'Alpha Splicing Van-01 (North Dhaka)');
    setFormSlaMins('90');
    setFormPreFix('LOS (Rx -40.0 dBm · Complete Break)');
    setFormNotes('');
    setJobModalOpen(true);
  };

  const openEditJobModal = (job: FiberCutJob) => {
    setEditingJob(job);
    setFormTitle(job.title);
    setFormSeverity(job.severity);
    setFormPopZone(job.popZone);
    setFormTjBox(job.tjBoxLocation);
    setFormGps(job.gpsCoords);
    setFormOtdrKm(String(job.otdrDistanceKm));
    setFormCoreCount(job.cableCoreCount);
    setFormCause(job.rootCause);
    setFormRetailImpacted(String(job.impactedRetailUsers));
    setFormCorpImpacted(String(job.impactedCorporateLinks));
    setFormCrewName(job.assignedCrewName);
    setFormSlaMins(String(job.slaTargetMinutes));
    setFormPreFix(job.preFixStatus);
    setFormNotes(job.notes);
    setJobModalOpen(true);
  };

  const handleSaveJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      onNotify?.('Fiber cut route / incident title is required.', 'error');
      return;
    }

    const matchedCrew = state.crews.find((c) => c.name === formCrewName);
    const crewPhoneVal = matchedCrew?.phone || '01711-000000';

    if (editingJob) {
      setState((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === editingJob.id
            ? {
                ...j,
                title: formTitle.trim(),
                severity: formSeverity,
                popZone: formPopZone,
                tjBoxLocation: formTjBox.trim() || j.tjBoxLocation,
                gpsCoords: formGps.trim() || j.gpsCoords,
                otdrDistanceKm: Math.max(0.05, Number(formOtdrKm) || 1),
                cableCoreCount: formCoreCount,
                rootCause: formCause,
                impactedRetailUsers: Math.max(0, Number(formRetailImpacted) || 0),
                impactedCorporateLinks: Math.max(0, Number(formCorpImpacted) || 0),
                assignedCrewName: formCrewName,
                assignedCrewPhone: crewPhoneVal,
                slaTargetMinutes: Math.max(15, Number(formSlaMins) || 90),
                preFixStatus: formPreFix.trim() || 'LOS',
                notes: formNotes.trim(),
              }
            : j
        ),
      }));
      onNotify?.(`Updated fiber cut job ${editingJob.jobCode}.`, 'success');
    } else {
      const created: FiberCutJob = {
        id: `job-${Date.now()}`,
        jobCode: `FC-EMG-${Math.floor(4100 + Math.random() * 899)}`,
        title: formTitle.trim(),
        severity: formSeverity,
        stage: 'Team Dispatched',
        popZone: formPopZone,
        tjBoxLocation: formTjBox.trim() || 'Nearest Distribution TJ Box',
        gpsCoords: formGps.trim() || '23.8103, 90.4125',
        otdrDistanceKm: Math.max(0.05, Number(formOtdrKm) || 1),
        cableCoreCount: formCoreCount,
        rootCause: formCause,
        impactedRetailUsers: Math.max(0, Number(formRetailImpacted) || 0),
        impactedCorporateLinks: Math.max(0, Number(formCorpImpacted) || 0),
        assignedCrewName: formCrewName,
        assignedCrewPhone: crewPhoneVal,
        slaTargetMinutes: Math.max(15, Number(formSlaMins) || 90),
        elapsedMinutes: 5,
        preFixStatus: formPreFix.trim() || 'LOS (Rx -40.0 dBm)',
        postSpliceLossDb: null,
        postSpliceRxDbm: null,
        materials: [],
        reportedAt: new Date().toISOString(),
        notes: formNotes.trim(),
      };
      setState((prev) => ({
        ...prev,
        jobs: [created, ...prev.jobs],
        crews: prev.crews.map((c) =>
          c.name === formCrewName ? { ...c, status: 'On Fiber Cut' } : c
        ),
      }));
      onNotify?.(`Dispatched ${formCrewName} to ${created.jobCode}.`, 'success');
    }

    setJobModalOpen(false);
  };

  const handleAdvanceStage = (job: FiberCutJob) => {
    const idx = DISPATCH_STAGES.indexOf(job.stage);
    if (idx < 0 || idx >= DISPATCH_STAGES.length - 1) return;
    const nextStage = DISPATCH_STAGES[idx + 1];

    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === job.id
          ? {
              ...j,
              stage: nextStage,
              elapsedMinutes: nextStage === 'Restored' ? Math.max(j.elapsedMinutes, 42) : j.elapsedMinutes + 12,
              postSpliceLossDb:
                nextStage === 'OTDR Verified' || nextStage === 'Restored'
                  ? j.postSpliceLossDb ?? 0.08
                  : j.postSpliceLossDb,
              postSpliceRxDbm:
                nextStage === 'OTDR Verified' || nextStage === 'Restored'
                  ? j.postSpliceRxDbm ?? -18.6
                  : j.postSpliceRxDbm,
              restoredAt: nextStage === 'Restored' ? new Date().toISOString() : j.restoredAt,
            }
          : j
      ),
      crews:
        nextStage === 'Restored'
          ? prev.crews.map((c) =>
              c.name === job.assignedCrewName
                ? { ...c, status: 'Available', jobsCompleted: c.jobsCompleted + 1 }
                : c
            )
          : prev.crews,
    }));

    onNotify?.(`${job.jobCode} moved to "${nextStage}".`, 'success');
  };

  const handleDeleteJob = (job: FiberCutJob) => {
    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.filter((j) => j.id !== job.id),
    }));
    onNotify?.(`Deleted dispatch job ${job.jobCode}.`, 'success');
  };

  const handleSaveOtdrVerification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetJob) return;
    const lossVal = Math.max(0.01, Number(otdrLossInput) || 0.08);
    const rxVal = Number(otdrRxInput) || -18.5;

    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === sheetJob.id
          ? {
              ...j,
              postSpliceLossDb: lossVal,
              postSpliceRxDbm: rxVal,
              stage: j.stage === 'Restored' ? 'Restored' : 'OTDR Verified',
            }
          : j
      ),
    }));
    onNotify?.(
      `Saved OTDR verification (${lossVal} dB loss · Rx ${rxVal} dBm) on ${sheetJob.jobCode}.`,
      'success'
    );
  };

  const handleAddMaterialToSheet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetJob) return;
    const preset = MATERIAL_PRESETS[Number(matPresetIdx)] || MATERIAL_PRESETS[0];
    const qty = Math.max(1, Number(matQty) || 1);

    const newItem: MaterialUsageItem = {
      id: `mat-${Date.now()}`,
      itemName: preset.itemName,
      quantity: qty,
      unit: preset.unit,
      unitCostBdt: preset.unitCostBdt,
    };

    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === sheetJob.id ? { ...j, materials: [...j.materials, newItem] } : j
      ),
    }));
    onNotify?.(`Added ${qty} ${preset.unit} of ${preset.itemName}.`, 'success');
  };

  const handleRemoveMaterial = (jobId: string, matId: string) => {
    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === jobId
          ? { ...j, materials: j.materials.filter((m) => m.id !== matId) }
          : j
      ),
    }));
  };

  const handleDownloadJobSheetPdf = (job: FiberCutJob) => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 32, 'F');

    doc.setTextColor(248, 250, 252);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(`${brandName.toUpperCase()} — FIBER CUT FIELD JOB SHEET`, 14, 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Job Code: ${job.jobCode}  |  Severity: ${job.severity}  |  Stage: ${job.stage}`,
      14,
      22
    );

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('1. Incident & OTDR Fault Location Details', 14, 42);

    autoTable(doc, {
      startY: 45,
      theme: 'grid',
      styles: { fontSize: 8.8, cellPadding: 2.5 },
      headStyles: { fillColor: [30, 41, 59], textColor: [248, 250, 252] },
      head: [['Field', 'Specification']],
      body: [
        ['Route / Incident Title', job.title],
        ['Serving POP / Zone', job.popZone],
        ['Nearest TJ Box / Landmark', job.tjBoxLocation],
        ['GPS Coordinates', job.gpsCoords],
        ['OTDR Fault Distance / Cable', `${job.otdrDistanceKm} km from POP · ${job.cableCoreCount}-Core Fiber`],
        ['Probable Root Cause', job.rootCause],
        ['Impacted Footprint', `${job.impactedRetailUsers} Retail PPPoE + ${job.impactedCorporateLinks} Corporate DIA`],
        ['Assigned Splicing Team', `${job.assignedCrewName} (${job.assignedCrewPhone})`],
        ['Pre-Fix Optical Status', job.preFixStatus],
        [
          'Post-Splice OTDR Verification',
          job.postSpliceLossDb !== null
            ? `Splice Loss: ${job.postSpliceLossDb} dB · Rx Optical Power: ${job.postSpliceRxDbm} dBm (PASS)`
            : 'Pending post-splice OTDR verification',
        ],
      ],
    });

    const nextY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 130) + 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('2. Material & Fiber Drum Consumption Ledger', 14, nextY);

    autoTable(doc, {
      startY: nextY + 3,
      theme: 'striped',
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      headStyles: { fillColor: [30, 41, 59], textColor: [248, 250, 252] },
      head: [['Item Description', 'Quantity', 'Unit Cost (BDT)', 'Subtotal (BDT)']],
      body:
        job.materials.length > 0
          ? [
              ...job.materials.map((m) => [
                m.itemName,
                `${m.quantity} ${m.unit}`,
                `BDT ${m.unitCostBdt.toLocaleString()}`,
                `BDT ${(m.quantity * m.unitCostBdt).toLocaleString()}`,
              ]),
              ['TOTAL MATERIAL COST', '', '', `BDT ${totalMaterialCost(job.materials).toLocaleString()}`],
            ]
          : [['No fiber/splice materials logged yet', '—', '—', 'BDT 0']],
    });

    const signY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 210) + 20;
    if (signY < 275) {
      doc.setDrawColor(148, 163, 184);
      doc.line(14, signY, 78, signY);
      doc.line(132, signY, 196, signY);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.text('Field Splicing Team Lead', 14, signY + 5);
      doc.text('NOC Shift Duty Engineer', 132, signY + 5);
    }

    doc.save(`Fiber_JobSheet_${job.jobCode}.pdf`);
    onNotify?.(`Downloaded Field Job Sheet PDF (${job.jobCode}).`, 'success');
  };

  const buildOutageSmsText = (job: FiberCutJob): string => {
    const hotline = ispProfile?.hotline || '09612-000000';
    if (smsType === 'restored') {
      if (smsLang === 'bn') {
        return `সম্মানিত গ্রাহক, ${job.popZone} এলাকায় ফাইবার ক্যাবল মেরামত সম্পন্ন হয়েছে এবং আপনার ইন্টারনেট সংযোগ পুনরায় চালু হয়েছে। ধৈর্য ধরে সাথে থাকার জন্য ধন্যবাদ। — ${brandName} NOC (হটলাইন: ${hotline})`;
      }
      return `Dear Subscriber, emergency fiber restoration in ${job.popZone} (${job.jobCode}) is complete and services are back online. Thank you for your patience. — ${brandName} NOC (${hotline})`;
    }
    if (smsLang === 'bn') {
      return `জরুরি বিজ্ঞপ্তি: ${job.popZone} এলাকায় (${job.rootCause}) কারণে মূল ফাইবার ক্যাবল ক্ষতিগ্রস্ত হয়েছে। আমাদের স্প্লাইসিং টিম (${job.tjBoxLocation}) কাজ করছে। আনুমানিক ${smsEtaMins} মিনিটের মধ্যে সংযোগ স্বাভাবিক হবে। সাময়িক অসুবিধার জন্য দুঃখিত। — ${brandName} (${hotline})`;
    }
    return `Service Alert (${job.jobCode}): An unplanned fiber cut in ${job.popZone} due to ${job.rootCause} is affecting connectivity. Our splicing crew is on-site at ${job.tjBoxLocation}. Estimated restoration: ${smsEtaMins} mins. — ${brandName} NOC (${hotline})`;
  };

  const handleCopySms = async () => {
    if (!smsJob) return;
    try {
      await navigator.clipboard.writeText(buildOutageSmsText(smsJob));
      setCopiedSms(true);
      setTimeout(() => setCopiedSms(false), 1800);
      onNotify?.(
        `Copied outage notice for ${smsJob.impactedRetailUsers} subscribers in ${smsJob.popZone}.`,
        'success'
      );
    } catch {
      onNotify?.('Clipboard access blocked by browser.', 'error');
    }
  };

  const handleAddCrew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!crewName.trim() || !crewLead.trim()) {
      onNotify?.('Crew Name and Lead Technician are required.', 'error');
      return;
    }
    const created: SplicingCrew = {
      id: `crew-${Date.now()}`,
      name: crewName.trim(),
      leadTechnician: crewLead.trim(),
      phone: crewPhone.trim() || '01700-000000',
      zone: crewZone.trim() || 'Dhaka Metro',
      splicerKit: crewKit.trim() || 'Fujikura Splicer + OTDR',
      status: 'Available',
      jobsCompleted: 0,
      avgMttrMinutes: 75,
    };
    setState((prev) => ({ ...prev, crews: [created, ...prev.crews] }));
    setCrewName('');
    setCrewLead('');
    setCrewPhone('');
    setCrewZone('');
    setCrewModalOpen(false);
    onNotify?.(`Added splicing team "${created.name}".`, 'success');
  };

  const handleToggleCrewStatus = (crew: SplicingCrew) => {
    const nextOrder: Record<SplicingCrew['status'], SplicingCrew['status']> = {
      Available: 'On Fiber Cut',
      'On Fiber Cut': 'Standby',
      Standby: 'Available',
    };
    setState((prev) => ({
      ...prev,
      crews: prev.crews.map((c) =>
        c.id === crew.id ? { ...c, status: nextOrder[c.status] } : c
      ),
    }));
  };

  const handleExportDispatchCsv = () => {
    const headers = [
      'Job Code',
      'Title',
      'Severity',
      'Stage',
      'POP Zone',
      'TJ Box',
      'OTDR (km)',
      'Core Count',
      'Cause',
      'Retail Impacted',
      'Corporate Impacted',
      'Crew',
      'Elapsed (min)',
      'Post-Splice Loss (dB)',
      'Material Cost (BDT)',
    ];
    const rows = state.jobs.map((j) => [
      j.jobCode,
      j.title,
      j.severity,
      j.stage,
      j.popZone,
      j.tjBoxLocation,
      String(j.otdrDistanceKm),
      `${j.cableCoreCount}C`,
      j.rootCause,
      String(j.impactedRetailUsers),
      String(j.impactedCorporateLinks),
      j.assignedCrewName,
      String(j.elapsedMinutes),
      j.postSpliceLossDb !== null ? String(j.postSpliceLossDb) : 'Pending',
      String(totalMaterialCost(j.materials)),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fiber_cut_dispatch_log_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('Exported Fiber Cut Dispatch CSV.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-400">
            FTTx Field Operations · Emergency Restoration &amp; OTDR Verification
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            Fiber Cut Emergency Dispatch &amp; Field Job Sheet
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Dispatch fusion splicing teams with exact OTDR fault distance and GPS coordinates, log
            pre/post-splice dB loss, track cable &amp; TJ box usage, export Field Job Sheet PDFs,
            and send Bengali/English customer outage notices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportDispatchCsv}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Export Log CSV
          </button>
          <button
            type="button"
            onClick={openNewJobModal}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" />
            Log Fiber Cut / Dispatch
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-900/75 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Active Fiber Cut Incidents</div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              metrics.activeCount > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {metrics.activeCount} Active
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            {metrics.p1Count} P1 Critical Backbone · {state.jobs.length} total logged
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Impacted Footprint (Live)</div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {metrics.activeRetailImpacted.toLocaleString()} Users
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            +{metrics.activeCorpImpacted} Corporate DIA / Sub-ISP links affected
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Average Restoration (MTTR)</div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {metrics.avgMttr} mins
          </div>
          <div className="mt-1.5 text-xs text-slate-400">
            Target SLA: &le; 90 mins (Backbone) / 120 mins (Ring)
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Fiber &amp; Splice Material Used</div>
          <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {metrics.totalCableMeters.toLocaleString()} m
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            Repair material cost: {formatBdt(metrics.totalMaterialSpend)}
          </div>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('board')}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'board'
              ? 'bg-slate-800 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Wrench className="h-3.5 w-3.5" />
          Emergency Dispatch Board ({state.jobs.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('crews')}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'crews'
              ? 'bg-slate-800 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Splicing Crews &amp; OTDR Kits ({state.crews.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('materials')}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'materials'
              ? 'bg-slate-800 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          Material &amp; Cable Ledger
        </button>
      </div>

      {/* TAB 1: DISPATCH BOARD */}
      {activeTab === 'board' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search job code, route, POP, TJ box, crew..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as DispatchSeverity | 'ALL')}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
              >
                <option value="ALL">All Severities</option>
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
                {(['ALL', 'ACTIVE', 'RESTORED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded px-2.5 py-1 text-xs font-medium ${
                      statusFilter === st
                        ? 'bg-slate-800 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {st === 'ALL' ? 'All Jobs' : st === 'ACTIVE' ? 'Active Cuts' : 'Restored'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75">
            {filteredJobs.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <Cable className="h-8 w-8 text-slate-600" />
                <p className="mt-3 text-sm font-medium text-slate-200">
                  No fiber cut jobs match your current filters
                </p>
                <button
                  type="button"
                  onClick={openNewJobModal}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Log Fiber Cut
                </button>
              </div>
            ) : (
              <table className="w-full min-w-[1100px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                    <th className="px-4 py-3">Incident &amp; OTDR Location</th>
                    <th className="px-4 py-3">Assigned Splicing Crew</th>
                    <th className="px-4 py-3 text-right">Impacted / SLA</th>
                    <th className="px-4 py-3">Workflow Stage &amp; OTDR</th>
                    <th className="px-4 py-3 text-right">Dispatch Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredJobs.map((job) => {
                    const isRestored = job.stage === 'Restored';
                    const slaBreachRisk = !isRestored && job.elapsedMinutes > job.slaTargetMinutes;
                    const stageIdx = DISPATCH_STAGES.indexOf(job.stage);
                    const nextStage =
                      stageIdx >= 0 && stageIdx < DISPATCH_STAGES.length - 1
                        ? DISPATCH_STAGES[stageIdx + 1]
                        : null;

                    return (
                      <tr key={job.id} className="transition-colors hover:bg-slate-800/40">
                        <td className="px-4 py-3.5 align-top">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold text-cyan-300">
                              {job.jobCode}
                            </span>
                            <span aria-hidden="true" className="text-slate-600">
                              ·
                            </span>
                            <span
                              className={`text-[11px] font-semibold ${
                                job.severity === 'P1 Critical Backbone'
                                  ? 'text-rose-400'
                                  : job.severity === 'P2 Distribution Ring'
                                    ? 'text-amber-400'
                                    : 'text-slate-300'
                              }`}
                            >
                              {job.severity}
                            </span>
                          </div>
                          <div className="mt-0.5 font-semibold text-slate-100">{job.title}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                            <MapPin className="h-3 w-3 text-slate-500" />
                            <span>{job.popZone}</span>
                            <span aria-hidden="true">·</span>
                            <span>{job.tjBoxLocation}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-slate-300">
                              OTDR {job.otdrDistanceKm} km ({job.cableCoreCount}C)
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            Cause: {job.rootCause} · GPS {job.gpsCoords}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <div className="font-medium text-slate-200">{job.assignedCrewName}</div>
                          <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                            {job.assignedCrewPhone}
                          </div>
                          <div className="mt-1 text-[11px] text-slate-500">
                            Materials: {formatBdt(totalMaterialCost(job.materials))} (
                            {job.materials.length} items)
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right align-top font-mono tabular-nums">
                          <div className="font-semibold text-slate-100">
                            {job.impactedRetailUsers} Retail · {job.impactedCorporateLinks} DIA
                          </div>
                          <div
                            className={`mt-1 inline-flex items-center gap-1 text-[11px] font-semibold ${
                              isRestored
                                ? 'text-emerald-400'
                                : slaBreachRisk
                                  ? 'text-rose-400'
                                  : 'text-amber-300'
                            }`}
                          >
                            <Clock className="h-3 w-3" />
                            {job.elapsedMinutes}m / {job.slaTargetMinutes}m SLA
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <div
                            className={`inline-flex items-center gap-1.5 font-semibold ${
                              isRestored
                                ? 'text-emerald-400'
                                : job.stage === 'OTDR Verified'
                                  ? 'text-cyan-300'
                                  : 'text-amber-400'
                            }`}
                          >
                            {isRestored ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <AlertTriangle className="h-3.5 w-3.5" />
                            )}
                            {job.stage}
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-slate-400">
                            {job.postSpliceLossDb !== null
                              ? `Post-OTDR: ${job.postSpliceLossDb} dB · Rx ${job.postSpliceRxDbm} dBm`
                              : job.preFixStatus}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right align-top">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {nextStage && (
                              <button
                                type="button"
                                onClick={() => handleAdvanceStage(job)}
                                className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-300 transition-colors hover:bg-cyan-500/20"
                              >
                                <ArrowRight className="h-3 w-3" />
                                {nextStage}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setSheetJobId(job.id);
                                setOtdrLossInput(
                                  job.postSpliceLossDb !== null
                                    ? String(job.postSpliceLossDb)
                                    : '0.08'
                                );
                                setOtdrRxInput(
                                  job.postSpliceRxDbm !== null
                                    ? String(job.postSpliceRxDbm)
                                    : '-18.4'
                                );
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-slate-500"
                            >
                              <ClipboardList className="h-3 w-3" />
                              Job Sheet
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSmsJob(job);
                                setSmsType(job.stage === 'Restored' ? 'restored' : 'outage');
                                setCopiedSms(false);
                              }}
                              title="Customer Outage SMS / WhatsApp Blast"
                              className="rounded-md border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:border-slate-500 hover:text-white"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditJobModal(job)}
                              title="Edit dispatch job"
                              className="rounded-md border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:border-slate-500 hover:text-white"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteJob(job)}
                              title="Delete job"
                              className="rounded-md border border-slate-800 bg-slate-900 p-1.5 text-slate-400 hover:border-rose-500/50 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SPLICING CREWS & OTDR KITS */}
      {activeTab === 'crews' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-400">
              Manage rapid-response splicing vans, bike teams, and fusion splicer + OTDR hardware
              kits.
            </p>
            <button
              type="button"
              onClick={() => setCrewModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Splicing Crew
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75">
            <table className="w-full min-w-[880px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                  <th className="px-4 py-3">Crew &amp; Lead Technician</th>
                  <th className="px-4 py-3">Coverage Zone</th>
                  <th className="px-4 py-3">Fusion Splicer &amp; OTDR Kit</th>
                  <th className="px-4 py-3 text-right">Jobs / Avg MTTR</th>
                  <th className="px-4 py-3 text-right">Duty Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {state.crews.map((crew) => (
                  <tr key={crew.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-100">{crew.name}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {crew.leadTechnician} · <span className="font-mono">{crew.phone}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-300">{crew.zone}</td>
                    <td className="px-4 py-3.5 font-mono text-[11px] text-cyan-200">
                      {crew.splicerKit}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-200">
                      {crew.jobsCompleted} jobs · {crew.avgMttrMinutes}m
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleCrewStatus(crew)}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          crew.status === 'Available'
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                            : crew.status === 'On Fiber Cut'
                              ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                              : 'border-slate-700 bg-slate-800 text-slate-300'
                        }`}
                      >
                        {crew.status}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: MATERIAL & CABLE CONSUMPTION LEDGER */}
      {activeTab === 'materials' && (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                <th className="px-4 py-3">Job Code &amp; Route</th>
                <th className="px-4 py-3">Material / Fiber Cable</th>
                <th className="px-4 py-3 text-right">Quantity</th>
                <th className="px-4 py-3 text-right">Unit Cost</th>
                <th className="px-4 py-3 text-right">Total Cost (BDT)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 tabular-nums">
              {state.jobs.flatMap((j) =>
                j.materials.map((m) => (
                  <tr key={`${j.id}-${m.id}`} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <span className="font-mono text-cyan-300">{j.jobCode}</span>
                      <div className="text-[11px] text-slate-400">{j.title}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-200">{m.itemName}</td>
                    <td className="px-4 py-3 text-right font-mono text-slate-200">
                      {m.quantity} {m.unit}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-400">
                      {formatBdt(m.unitCostBdt)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-100">
                      {formatBdt(m.quantity * m.unitCostBdt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* LOG / EDIT FIBER CUT MODAL */}
      {jobModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-100">
                {editingJob ? `Edit Dispatch Job ${editingJob.jobCode}` : 'Log Fiber Cut & Dispatch Crew'}
              </h2>
              <button
                type="button"
                onClick={() => setJobModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveJob} className="max-h-[80vh] space-y-4 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-300">Route / Incident Title *</label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g. Banani → Gulshan-2 48C Trunk Cut"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Severity</label>
                  <select
                    value={formSeverity}
                    onChange={(e) => setFormSeverity(e.target.value as DispatchSeverity)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {SEVERITIES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-slate-300">Serving POP / Zone</label>
                  <select
                    value={formPopZone}
                    onChange={(e) => setFormPopZone(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {popOptions.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Nearest TJ Box / Pole Landmark</label>
                  <input
                    type="text"
                    value={formTjBox}
                    onChange={(e) => setFormTjBox(e.target.value)}
                    placeholder="TJ-UTT-18 (Road 11 Pole #24)"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div>
                  <label className="block font-medium text-slate-300">OTDR Distance (km)</label>
                  <input
                    type="number"
                    step={0.01}
                    min={0.05}
                    value={formOtdrKm}
                    onChange={(e) => setFormOtdrKm(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Cable Cores</label>
                  <select
                    value={formCoreCount}
                    onChange={(e) => setFormCoreCount(Number(e.target.value) as 12 | 24 | 48 | 96)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value={12}>12 Core</option>
                    <option value={24}>24 Core</option>
                    <option value={48}>48 Core</option>
                    <option value={96}>96 Core</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-300">GPS Coordinates</label>
                  <input
                    type="text"
                    value={formGps}
                    onChange={(e) => setFormGps(e.target.value)}
                    placeholder="23.8682, 90.4004"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-slate-300">Probable Root Cause</label>
                  <select
                    value={formCause}
                    onChange={(e) => setFormCause(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {FIBER_CUT_CAUSES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Assign Splicing Crew</label>
                  <select
                    value={formCrewName}
                    onChange={(e) => setFormCrewName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {state.crews.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name} ({c.status})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-medium text-slate-300">Impacted Retail Users</label>
                  <input
                    type="number"
                    min={0}
                    value={formRetailImpacted}
                    onChange={(e) => setFormRetailImpacted(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Impacted Corporate DIA</label>
                  <input
                    type="number"
                    min={0}
                    value={formCorpImpacted}
                    onChange={(e) => setFormCorpImpacted(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Target Restore SLA (min)</label>
                  <input
                    type="number"
                    min={15}
                    value={formSlaMins}
                    onChange={(e) => setFormSlaMins(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-300">Pre-Fix OLT / OTDR Reading &amp; Notes</label>
                <div className="mt-1 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={formPreFix}
                    onChange={(e) => setFormPreFix(e.target.value)}
                    placeholder="LOS (Rx -40.0 dBm)"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Priority cores, road access notes..."
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setJobModalOpen(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  {editingJob ? 'Save Changes' : 'Dispatch Splicing Crew'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FIELD JOB SHEET, OTDR VERIFICATION & MATERIAL MODAL */}
      {sheetJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-100">
                  Field Job Sheet · {sheetJob.jobCode}
                </h2>
                <p className="text-xs text-slate-400">
                  {sheetJob.title} · {sheetJob.assignedCrewName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadJobSheetPdf(sheetJob)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Job Sheet PDF
                </button>
                <button
                  type="button"
                  onClick={() => setSheetJobId(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="max-h-[80vh] space-y-5 overflow-y-auto p-5 text-xs">
              {/* Post-Splice OTDR Verification */}
              <form
                onSubmit={handleSaveOtdrVerification}
                className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/70 p-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold text-slate-100">
                    <Radio className="h-4 w-4 text-cyan-400" />
                    Post-Splice OTDR Optical Verification
                  </div>
                  {sheetJob.postSpliceLossDb !== null && (
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        sheetJob.postSpliceLossDb <= 0.15 ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {sheetJob.postSpliceLossDb <= 0.15
                        ? 'PASS (≤ 0.15 dB splice target)'
                        : 'HIGH LOSS — RE-SPLICE RECOMMENDED'}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-slate-400">Measured Splice Loss (dB)</label>
                    <input
                      type="number"
                      step={0.01}
                      min={0.01}
                      max={10}
                      value={otdrLossInput}
                      onChange={(e) => setOtdrLossInput(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400">Post-Fix OLT/ONU Rx (dBm)</label>
                    <input
                      type="number"
                      step={0.1}
                      min={-40}
                      max={0}
                      value={otdrRxInput}
                      onChange={(e) => setOtdrRxInput(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full rounded-lg bg-slate-800 px-3 py-2 font-semibold text-cyan-300 hover:bg-slate-700"
                    >
                      Verify OTDR Reading
                    </button>
                  </div>
                </div>
              </form>

              {/* Material & Cable Consumption */}
              <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-100">
                    Cable &amp; Splice Material Used
                  </span>
                  <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                    Total: {formatBdt(totalMaterialCost(sheetJob.materials))}
                  </span>
                </div>

                <form
                  onSubmit={handleAddMaterialToSheet}
                  className="grid grid-cols-1 gap-2.5 sm:grid-cols-12"
                >
                  <select
                    value={matPresetIdx}
                    onChange={(e) => setMatPresetIdx(e.target.value)}
                    className="sm:col-span-7 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {MATERIAL_PRESETS.map((p, idx) => (
                      <option key={p.itemName} value={String(idx)}>
                        {p.itemName} ({formatBdt(p.unitCostBdt)}/{p.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={matQty}
                    onChange={(e) => setMatQty(e.target.value)}
                    className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-3 rounded-lg bg-slate-800 px-3 py-2 font-semibold text-cyan-300 hover:bg-slate-700"
                  >
                    + Add Item
                  </button>
                </form>

                <div className="divide-y divide-slate-800 rounded-lg border border-slate-800">
                  {sheetJob.materials.length === 0 ? (
                    <div className="p-3 text-center text-slate-500">
                      No cable or splice materials logged yet.
                    </div>
                  ) : (
                    sheetJob.materials.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between px-3 py-2.5 font-mono tabular-nums"
                      >
                        <span className="font-sans text-slate-200">{m.itemName}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-slate-400">
                            {m.quantity} {m.unit}
                          </span>
                          <span className="font-semibold text-slate-100">
                            {formatBdt(m.quantity * m.unitCostBdt)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveMaterial(sheetJob.id, m.id)}
                            className="text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMER OUTAGE SMS / WHATSAPP BLAST MODAL */}
      {smsJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-100">
                  Subscriber Outage SMS / WhatsApp Blast
                </h2>
                <p className="text-xs text-slate-400">
                  {smsJob.popZone} · {smsJob.impactedRetailUsers} Retail +{' '}
                  {smsJob.impactedCorporateLinks} Corporate DIA
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSmsJob(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-1">
                  <button
                    type="button"
                    onClick={() => setSmsType('outage')}
                    className={`rounded px-2.5 py-1 font-medium ${
                      smsType === 'outage' ? 'bg-slate-800 text-amber-300' : 'text-slate-400'
                    }`}
                  >
                    Outage Notice
                  </button>
                  <button
                    type="button"
                    onClick={() => setSmsType('restored')}
                    className={`rounded px-2.5 py-1 font-medium ${
                      smsType === 'restored' ? 'bg-slate-800 text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    Restored Notice
                  </button>
                </div>

                <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-1">
                  <button
                    type="button"
                    onClick={() => setSmsLang('bn')}
                    className={`rounded px-2.5 py-1 font-medium ${
                      smsLang === 'bn' ? 'bg-slate-800 text-cyan-300' : 'text-slate-400'
                    }`}
                  >
                    Bengali
                  </button>
                  <button
                    type="button"
                    onClick={() => setSmsLang('en')}
                    className={`rounded px-2.5 py-1 font-medium ${
                      smsLang === 'en' ? 'bg-slate-800 text-cyan-300' : 'text-slate-400'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>

              {smsType === 'outage' && (
                <div>
                  <label className="block font-medium text-slate-300">Estimated Restoration (Minutes)</label>
                  <input
                    type="number"
                    min={10}
                    value={smsEtaMins}
                    onChange={(e) => setSmsEtaMins(e.target.value)}
                    className="mt-1 w-32 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              )}

              <textarea
                readOnly
                rows={6}
                value={buildOutageSmsText(smsJob)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 leading-relaxed text-slate-200 focus:outline-none"
              />

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setSmsJob(null)}
                  className="rounded-lg border border-slate-700 px-4 py-2 font-medium text-slate-300 hover:bg-slate-800"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleCopySms}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  {copiedSms ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copiedSms ? 'Copied' : 'Copy SMS / WhatsApp'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADD SPLICING CREW MODAL */}
      {crewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-100">Add Field Splicing Crew</h2>
              <button
                type="button"
                onClick={() => setCrewModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddCrew} className="space-y-3.5 p-5 text-xs">
              <div>
                <label className="block font-medium text-slate-300">Crew / Van Name *</label>
                <input
                  type="text"
                  required
                  value={crewName}
                  onChange={(e) => setCrewName(e.target.value)}
                  placeholder="e.g. Echo Splicing Van-02 (Narayanganj)"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-300">Lead Technician *</label>
                  <input
                    type="text"
                    required
                    value={crewLead}
                    onChange={(e) => setCrewLead(e.target.value)}
                    placeholder="Engr. Name"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Phone</label>
                  <input
                    type="text"
                    value={crewPhone}
                    onChange={(e) => setCrewPhone(e.target.value)}
                    placeholder="017XX-XXXXXX"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-300">Coverage Zone</label>
                <input
                  type="text"
                  value={crewZone}
                  onChange={(e) => setCrewZone(e.target.value)}
                  placeholder="Narayanganj, Jatrabari & Demra"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300">Splicer &amp; OTDR Kit</label>
                <input
                  type="text"
                  value={crewKit}
                  onChange={(e) => setCrewKit(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setCrewModalOpen(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  Add Crew
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  MapPin,
  Network,
  Plus,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  macCorporateApi,
  type MacCorporateDealRecord,
  type MacCorporateDealStage,
  type MacCorporateDivision,
  type MacCorporateOverviewResponse,
  type MacCorporateServiceType,
} from '../api/client';
import type { PortalRole, StaffTier } from '../types';

interface MacCorporateDivisionHubProps {
  token: string | null;
  activeRole: PortalRole;
  staffTier?: StaffTier;
  actorName?: string;
  onNotify: (msg: string) => void;
  onOpenStaffRbac?: () => void;
}

const STAGE_STYLE: Record<MacCorporateDealStage, string> = {
  Lead: 'border-slate-700 bg-slate-900 text-slate-300',
  'Feasibility Requested': 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  Feasible: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  'Not Feasible': 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  'PO / Work Order': 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300',
  Commissioning: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  'UAT Handover': 'border-violet-500/40 bg-violet-500/15 text-violet-300',
  'Billing Active': 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
};

const TIER_LABEL_MAP: Record<string, { label: string; badge: string }> = {
  'mac-marketing': {
    label: 'MAC Marketing (Channel KAM)',
    badge: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  'mac-engineer': {
    label: 'MAC Provisioning Engineer',
    badge: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  },
  'corporate-marketing': {
    label: 'Corporate Marketing (Enterprise KAM)',
    badge: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  'corporate-engineer': {
    label: 'Corporate Delivery Engineer',
    badge: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
};

function fmtBdt(v: number): string {
  return `৳${Math.round(v || 0).toLocaleString('en-BD')}`;
}

export const MacCorporateDivisionHub: React.FC<MacCorporateDivisionHubProps> = ({
  token,
  activeRole,
  staffTier,
  actorName,
  onNotify,
  onOpenStaffRbac,
}) => {
  const [subTab, setSubTab] = useState<'pipeline' | 'kam-targets' | 'team-roles'>('pipeline');
  const [divisionFilter, setDivisionFilter] = useState<'ALL' | MacCorporateDivision>('ALL');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<MacCorporateOverviewResponse | null>(null);
  const [showNewDeal, setShowNewDeal] = useState(false);

  // New Deal + Feasibility form
  const [newDivision, setNewDivision] = useState<MacCorporateDivision>('Corporate');
  const [newClientCompany, setNewClientCompany] = useState('');
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newLocationAddress, setNewLocationAddress] = useState('');
  const [newDistrict, setNewDistrict] = useState('Dhaka');
  const [newServiceType, setNewServiceType] = useState<MacCorporateServiceType>('Corporate DIA (1:1)');
  const [newMbps, setNewMbps] = useState(100);
  const [newMrc, setNewMrc] = useState(40000);
  const [newOtc, setNewOtc] = useState(15000);
  const [newContractMonths, setNewContractMonths] = useState(12);
  const [newSla, setNewSla] = useState('99.5%');
  const [newNotes, setNewNotes] = useState('');
  const [creating, setCreating] = useState(false);

  // Active inline action modal state (Feasibility / Work Order / Commission / UAT)
  const [activeAction, setActiveAction] = useState<{
    deal: MacCorporateDealRecord;
    mode: 'feasibility' | 'work-order' | 'commission' | 'uat';
  } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Feasibility inputs
  const [fPop, setFPop] = useState('');
  const [fNttn, setFNttn] = useState('Summit Communications');
  const [fMeters, setFMeters] = useState(650);
  const [fCapex, setFCapex] = useState(14000);
  const [fNttnCost, setFNttnCost] = useState(8000);
  const [fNotes, setFNotes] = useState('');

  // PO / Work Order inputs
  const [poRef, setPoRef] = useState('');
  const [poMrc, setPoMrc] = useState(0);
  const [poOtc, setPoOtc] = useState(0);

  // Commissioning inputs
  const [cVlan, setCVlan] = useState(2500);
  const [cPublicIp, setCPublicIp] = useState('103.145.120.144/29');
  const [cBgpAsn, setCBgpAsn] = useState('');
  const [cPrimary, setCPrimary] = useState('CCR2216-Core-SFP+4');
  const [cBackup, setCBackup] = useState('');
  const [cOltPort, setCOltPort] = useState('');

  // UAT inputs
  const [uDown, setUDown] = useState(100);
  const [uUp, setUUp] = useState(100);
  const [uLatency, setULatency] = useState(3.2);
  const [uSignedBy, setUSignedBy] = useState('');

  // KAM Target form
  const [tKamName, setTKamName] = useState('');
  const [tDivision, setTDivision] = useState<MacCorporateDivision>('Corporate');
  const [tMrcTarget, setTMrcTarget] = useState(250000);
  const [tOtcTarget, setTOtcTarget] = useState(60000);
  const [tCommPct, setTCommPct] = useState(8);
  const [savingTarget, setSavingTarget] = useState(false);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await macCorporateApi.getOverview(token);
      setData(res);
      if (res.scope.lockedDivision) {
        setDivisionFilter(res.scope.lockedDivision);
        setNewDivision(res.scope.lockedDivision);
        setNewServiceType(
          res.scope.lockedDivision === 'MAC' ? 'MAC Bandwidth Pool' : 'Corporate DIA (1:1)'
        );
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load MAC & Corporate Division.');
    } finally {
      setLoading(false);
    }
  }, [token, onNotify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openActionModal = (
    deal: MacCorporateDealRecord,
    mode: 'feasibility' | 'work-order' | 'commission' | 'uat'
  ) => {
    setActiveAction({ deal, mode });
    if (mode === 'feasibility') {
      setFPop(deal.feasibility.nearestPop || 'Dhaka Core POP-01');
      setFNttn(deal.feasibility.nttnCarrier === 'Pending Survey' ? 'Summit Communications' : deal.feasibility.nttnCarrier);
      setFMeters(deal.feasibility.fiberDistanceMeters || 750);
      setFCapex(deal.feasibility.capexEstimateBdt || 15000);
      setFNttnCost(deal.feasibility.nttnMonthlyCostBdt || 8000);
      setFNotes(deal.feasibility.engineerNotes || '');
    } else if (mode === 'work-order') {
      setPoRef(deal.poReference || `PO/${deal.division}/${new Date().getUTCFullYear()}/${Math.floor(100 + Math.random() * 899)}`);
      setPoMrc(deal.proposedMrcBdt);
      setPoOtc(deal.proposedOtcBdt);
    } else if (mode === 'commission') {
      setCVlan(deal.commissioning.vlanId || (deal.division === 'MAC' ? 3120 : 2420));
      setCPublicIp(deal.commissioning.publicIpBlock || (deal.division === 'Corporate' ? '103.145.120.160/29' : '103.145.122.48/30'));
      setCBgpAsn(deal.commissioning.bgpAsn || '');
      setCPrimary(deal.commissioning.primaryUplink === 'Pending Feasibility' ? 'CCR2216-Core-SFP+2' : deal.commissioning.primaryUplink);
      setCBackup(deal.commissioning.backupUplink || (deal.division === 'Corporate' ? 'Summit-NTTN-Backup-Ring' : ''));
      setCOltPort(deal.commissioning.oltPort || (deal.division === 'MAC' ? 'OLT-01 PON 0/4' : 'L2-Switch ge-0/0/18'));
    } else if (mode === 'uat') {
      setUDown(deal.requestedMbps);
      setUUp(deal.requestedMbps);
      setULatency(3.1);
      setUSignedBy(deal.contactName);
    }
  };

  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onNotify('Sign in to your live ISP account to submit a deal.');
      return;
    }
    setCreating(true);
    try {
      const res = await macCorporateApi.createDeal(token, {
        division: newDivision,
        clientCompany: newClientCompany,
        contactName: newContactName,
        contactPhone: newContactPhone,
        locationAddress: newLocationAddress,
        district: newDistrict,
        serviceType: newServiceType,
        requestedMbps: newMbps,
        proposedMrcBdt: newMrc,
        proposedOtcBdt: newOtc,
        contractMonths: newContractMonths,
        slaTargetPct: newSla,
        notes: newNotes,
      });
      onNotify(res.message);
      setNewClientCompany('');
      setNewContactName('');
      setNewContactPhone('');
      setNewLocationAddress('');
      setNewNotes('');
      setShowNewDeal(false);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create deal.');
    } finally {
      setCreating(false);
    }
  };

  const handleFeasibilitySubmit = async (verdict: 'Feasible' | 'Not Feasible') => {
    if (!token || !activeAction) return;
    setActionBusy(true);
    try {
      const res = await macCorporateApi.submitFeasibility(token, activeAction.deal.id, {
        status: verdict,
        nearestPop: fPop,
        nttnCarrier: fNttn,
        fiberDistanceMeters: fMeters,
        capexEstimateBdt: fCapex,
        nttnMonthlyCostBdt: fNttnCost,
        engineerNotes: fNotes,
      });
      onNotify(res.message);
      setActiveAction(null);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to submit feasibility.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleWorkOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !activeAction) return;
    setActionBusy(true);
    try {
      const res = await macCorporateApi.recordWorkOrder(token, activeAction.deal.id, {
        poReference: poRef,
        proposedMrcBdt: poMrc,
        proposedOtcBdt: poOtc,
      });
      onNotify(res.message);
      setActiveAction(null);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to record Work Order.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCommissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !activeAction) return;
    setActionBusy(true);
    try {
      const res = await macCorporateApi.commissionLink(token, activeAction.deal.id, {
        vlanId: cVlan,
        publicIpBlock: cPublicIp,
        bgpAsn: cBgpAsn,
        primaryUplink: cPrimary,
        backupUplink: cBackup,
        oltPort: cOltPort,
      });
      onNotify(res.message);
      setActiveAction(null);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save commissioning.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleUatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !activeAction) return;
    setActionBusy(true);
    try {
      const res = await macCorporateApi.completeUatHandover(token, activeAction.deal.id, {
        uatDownloadMbps: uDown,
        uatUploadMbps: uUp,
        uatLatencyMs: uLatency,
        uatSignedBy: uSignedBy,
      });
      onNotify(res.message);
      setActiveAction(null);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to complete UAT handover.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingTarget(true);
    try {
      const res = await macCorporateApi.saveKamTarget(token, {
        kamName: tKamName,
        division: tDivision,
        monthlyMrcTargetBdt: tMrcTarget,
        monthlyOtcTargetBdt: tOtcTarget,
        commissionPct: tCommPct,
      });
      onNotify(res.message);
      setTKamName('');
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save KAM target.');
    } finally {
      setSavingTarget(false);
    }
  };

  const scope = data?.scope || {
    lockedDivision: null,
    canCreateDeal: activeRole === 'system' || activeRole === 'admin' || activeRole === 'marketing',
    canRecordWorkOrder: activeRole === 'system' || activeRole === 'admin' || activeRole === 'marketing',
    canApproveFeasibility: activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc' || activeRole === 'engineer',
    canCommissionUat: activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc' || activeRole === 'engineer',
    canManageTargets: activeRole === 'system' || activeRole === 'admin',
  };

  const deals = (data?.deals || []).filter((d) =>
    divisionFilter === 'ALL' ? true : d.division === divisionFilter
  );

  const summary = data?.summary || {
    totalDeals: 0,
    pendingFeasibility: 0,
    readyForPo: 0,
    inCommissioning: 0,
    billingActiveCount: 0,
    activeMrcBdt: 0,
    pipelineMrcBdt: 0,
    activeOtcBdt: 0,
  };

  const activeRoleBadge =
    staffTier && TIER_LABEL_MAP[staffTier]
      ? TIER_LABEL_MAP[staffTier]
      : {
          label:
            activeRole === 'system' || activeRole === 'admin'
              ? 'Full MAC & Corporate Command'
              : activeRole === 'marketing'
                ? 'B2B Marketing & KAM Desk'
                : 'Enterprise / MAC Engineering Desk',
          badge: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
        };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1527] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${activeRoleBadge.badge}`}>
                {activeRoleBadge.label}
              </span>
              {scope.lockedDivision && (
                <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                  Division Lock: {scope.lockedDivision}
                </span>
              )}
            </div>
            <h2 className="mt-2 text-lg font-bold text-white">
              MAC Reseller &amp; Corporate Enterprise Division Hub
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              End-to-end Tier-1 ISP B2B workflow: <span className="text-slate-200">KAM Deal &amp; Feasibility Request</span> →{' '}
              <span className="text-slate-200">Engineer Optical Survey</span> → <span className="text-slate-200">Work Order (PO)</span> →{' '}
              <span className="text-slate-200">VLAN / Public IP / Dual-Path Commissioning</span> → <span className="text-emerald-300">UAT Sign-off &amp; Recurring MRC Billing</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {scope.canCreateDeal && (
              <button
                type="button"
                onClick={() => setShowNewDeal((v) => !v)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                <Plus className="h-4 w-4" />
                New Deal / Feasibility
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Sync
            </button>
          </div>
        </div>

        {/* 4 KPI Summary Cards */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Active Recurring MRC
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-400">
              {fmtBdt(summary.activeMrcBdt)}
              <span className="ml-1 text-[11px] font-normal text-slate-500">/mo</span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {summary.billingActiveCount} UAT-signed live links
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Pending Engineer Feasibility
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-400">
              {summary.pendingFeasibility}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {summary.readyForPo} feasible &amp; awaiting PO
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              PO / Commissioning Queue
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-cyan-400">
              {summary.inCommissioning}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              VLAN, Public IP &amp; UAT delivery
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Pipeline MRC + OTC
            </div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
              {fmtBdt(summary.pipelineMrcBdt)}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-400">
              OTC Closed: {fmtBdt(summary.activeOtcBdt)}
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSubTab('pipeline')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                subTab === 'pipeline'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              Feasibility → UAT Pipeline ({deals.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('kam-targets')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                subTab === 'kam-targets'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Award className="h-3.5 w-3.5" />
              KAM MRC / OTC Targets &amp; Commission
            </button>
            <button
              type="button"
              onClick={() => setSubTab('team-roles')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                subTab === 'team-roles'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              4-Role Division Roster ({data?.teamRoster.length || 0})
            </button>
          </div>

          {subTab === 'pipeline' && !scope.lockedDivision && (
            <div className="flex items-center gap-1">
              {(['ALL', 'Corporate', 'MAC'] as const).map((div) => (
                <button
                  key={div}
                  type="button"
                  onClick={() => setDivisionFilter(div)}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                    divisionFilter === div
                      ? 'bg-slate-100 text-slate-950'
                      : 'border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {div === 'ALL' ? 'All Divisions' : div === 'MAC' ? 'MAC Wholesale' : 'Corporate DIA'}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* NEW DEAL + FEASIBILITY REQUEST DRAWER */}
      {showNewDeal && scope.canCreateDeal && (
        <form
          onSubmit={handleCreateDeal}
          className="rounded-xl border border-cyan-500/40 bg-[#0c162b] p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Briefcase className="h-4 w-4 text-cyan-400" />
              Create New MAC / Corporate Deal &amp; Request Site Feasibility
            </div>
            <button
              type="button"
              onClick={() => setShowNewDeal(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-400">Division</label>
              <select
                value={newDivision}
                disabled={Boolean(scope.lockedDivision)}
                onChange={(e) => {
                  const next = e.target.value as MacCorporateDivision;
                  setNewDivision(next);
                  setNewServiceType(next === 'MAC' ? 'MAC Bandwidth Pool' : 'Corporate DIA (1:1)');
                }}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                <option value="Corporate">Corporate / Enterprise (DIA / MPLS / BGP)</option>
                <option value="MAC">MAC Reseller / Wholesale (VLAN / Bandwidth Pool)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-400">Service Type</label>
              <select
                value={newServiceType}
                onChange={(e) => setNewServiceType(e.target.value as MacCorporateServiceType)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                {newDivision === 'Corporate' ? (
                  <>
                    <option value="Corporate DIA (1:1)">Corporate DIA (1:1 Dedicated)</option>
                    <option value="Dual-Path BGP Enterprise">Dual-Path BGP Enterprise</option>
                    <option value="MPLS / P2P Data Link">MPLS / P2P Data Link</option>
                  </>
                ) : (
                  <>
                    <option value="MAC Bandwidth Pool">MAC Bandwidth Pool (Mbps Wholesale)</option>
                    <option value="MAC Per-User PPPoE">MAC Per-User PPPoE Sharing</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-400">
                Client / Reseller Company *
              </label>
              <input
                type="text"
                required
                value={newClientCompany}
                onChange={(e) => setNewClientCompany(e.target.value)}
                placeholder="e.g. Dhaka Bank Gulshan / Uttara Net"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-400">Contact Person</label>
              <input
                type="text"
                value={newContactName}
                onChange={(e) => setNewContactName(e.target.value)}
                placeholder="IT Head / Owner Name"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-400">Contact Phone *</label>
              <input
                type="text"
                required
                value={newContactPhone}
                onChange={(e) => setNewContactPhone(e.target.value)}
                placeholder="+88017..."
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-400">District / Zone</label>
              <input
                type="text"
                value={newDistrict}
                onChange={(e) => setNewDistrict(e.target.value)}
                placeholder="Dhaka / Gazipur / Chattogram"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold uppercase text-slate-400">
                Exact Installation / POP Handover Address *
              </label>
              <input
                type="text"
                required
                value={newLocationAddress}
                onChange={(e) => setNewLocationAddress(e.target.value)}
                placeholder="House, Road, Floor, Industrial Area or Bazar location"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-400">SLA Target</label>
              <input
                type="text"
                value={newSla}
                onChange={(e) => setNewSla(e.target.value)}
                placeholder="99.5% or 99.9%"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-400">Bandwidth (Mbps)</label>
              <input
                type="number"
                min={10}
                value={newMbps}
                onChange={(e) => setNewMbps(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-400">Proposed MRC (৳/mo)</label>
              <input
                type="number"
                min={1000}
                value={newMrc}
                onChange={(e) => setNewMrc(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-400">OTC (৳)</label>
                <input
                  type="number"
                  min={0}
                  value={newOtc}
                  onChange={(e) => setNewOtc(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-400">Contract (Mo)</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={newContractMonths}
                  onChange={(e) => setNewContractMonths(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Optional technical requirement notes (e.g. Dual Path, /29 IP, BGP, OLT port)..."
              className="min-w-[260px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              disabled={creating}
              className="whitespace-nowrap shrink-0 rounded-lg bg-cyan-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {creating ? 'Submitting...' : 'Submit & Request Engineer Feasibility'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 1: PIPELINE CARDS */}
      {subTab === 'pipeline' && (
        <div className="space-y-4">
          {deals.map((deal) => (
            <div key={deal.id} className="rounded-xl border border-slate-800 bg-[#0d1527] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-3.5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-cyan-300">{deal.dealCode}</span>
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                        deal.division === 'Corporate'
                          ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                          : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {deal.division.toUpperCase()}
                    </span>
                    <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-300">
                      {deal.serviceType}
                    </span>
                    <span className={`rounded border px-2 py-0.5 text-[11px] font-bold ${STAGE_STYLE[deal.stage]}`}>
                      {deal.stage}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-white">{deal.clientCompany}</h3>
                  <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-slate-500" />
                      {deal.locationAddress}, {deal.district}
                    </span>
                    <span className="font-mono">
                      {deal.contactName} ({deal.contactPhone})
                    </span>
                    <span>KAM: <strong className="text-slate-200">{deal.kamName}</strong></span>
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-mono text-lg font-bold tabular-nums text-emerald-400">
                    {deal.requestedMbps} Mbps · {fmtBdt(deal.proposedMrcBdt)}/mo
                  </div>
                  <div className="font-mono text-[11px] text-slate-400">
                    OTC: {fmtBdt(deal.proposedOtcBdt)} • Contract: {deal.contractMonths}m • SLA {deal.slaTargetPct}
                  </div>
                  {deal.poReference && (
                    <div className="mt-0.5 font-mono text-[11px] text-indigo-300">
                      PO Ref: {deal.poReference}
                    </div>
                  )}
                </div>
              </div>

              {/* Technical Summary Grid: Feasibility + Commissioning + UAT */}
              <div className="mt-3.5 grid grid-cols-1 gap-3 lg:grid-cols-3">
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <span>1. Site Feasibility Survey</span>
                    <span
                      className={
                        deal.feasibility.status === 'Feasible'
                          ? 'text-emerald-400'
                          : deal.feasibility.status === 'Not Feasible'
                            ? 'text-rose-400'
                            : 'text-amber-400'
                      }
                    >
                      {deal.feasibility.status}
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-1 text-[11px] text-slate-300">
                    <div>POP: <span className="font-mono text-white">{deal.feasibility.nearestPop}</span></div>
                    <div>Carrier: <span className="text-white">{deal.feasibility.nttnCarrier}</span></div>
                    <div className="font-mono">
                      Fiber: {deal.feasibility.fiberDistanceMeters}m • CAPEX: {fmtBdt(deal.feasibility.capexEstimateBdt)} • NTTN: {fmtBdt(deal.feasibility.nttnMonthlyCostBdt)}/mo
                    </div>
                    {deal.feasibility.reviewedBy && (
                      <div className="text-slate-400">Surveyed by {deal.feasibility.reviewedBy}</div>
                    )}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    2. VLAN, Public IP &amp; Uplink Spec
                  </div>
                  <div className="mt-1.5 space-y-1 font-mono text-[11px] text-slate-300">
                    <div>
                      VLAN: <span className="text-cyan-300">{deal.commissioning.vlanId || 'Pending'}</span> • IP:{' '}
                      <span className="text-emerald-300">{deal.commissioning.publicIpBlock || 'Pending'}</span>
                    </div>
                    <div>Primary: <span className="text-white">{deal.commissioning.primaryUplink}</span></div>
                    {deal.commissioning.backupUplink && (
                      <div>Backup: <span className="text-sky-300">{deal.commissioning.backupUplink}</span></div>
                    )}
                    {(deal.commissioning.oltPort || deal.commissioning.bgpAsn) && (
                      <div>
                        {deal.commissioning.oltPort ? `Port: ${deal.commissioning.oltPort}` : ''}{' '}
                        {deal.commissioning.bgpAsn ? `• BGP: ${deal.commissioning.bgpAsn}` : ''}
                      </div>
                    )}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    3. UAT Sign-off &amp; Billing Status
                  </div>
                  {deal.commissioning.uatSignedAt ? (
                    <div className="mt-1.5 space-y-1 font-mono text-[11px] text-emerald-300">
                      <div>
                        Speed: {deal.commissioning.uatDownloadMbps}/{deal.commissioning.uatUploadMbps} Mbps • Latency: {deal.commissioning.uatLatencyMs}ms
                      </div>
                      <div className="text-slate-200">Signed by: {deal.commissioning.uatSignedBy}</div>
                      <div className="text-emerald-400 font-bold">Recurring MRC Billing ACTIVE</div>
                    </div>
                  ) : (
                    <div className="mt-1.5 text-[11px] text-slate-400">
                      Billing stays paused until Engineering completes speed/latency test &amp; client UAT sign-off.
                    </div>
                  )}
                </div>
              </div>

              {/* Role-Aware Next Step Action Bar */}
              <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2">
                {scope.canApproveFeasibility &&
                  (deal.stage === 'Lead' || deal.stage === 'Feasibility Requested' || deal.stage === 'Not Feasible') && (
                    <button
                      type="button"
                      onClick={() => openActionModal(deal, 'feasibility')}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      Submit Feasibility Survey
                    </button>
                  )}

                {scope.canRecordWorkOrder && deal.stage === 'Feasible' && (
                  <button
                    type="button"
                    onClick={() => openActionModal(deal, 'work-order')}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-400"
                  >
                    <FileCheck2 className="h-3.5 w-3.5" />
                    Record PO / Work Order
                  </button>
                )}

                {scope.canCommissionUat &&
                  (deal.stage === 'PO / Work Order' || deal.stage === 'Commissioning') && (
                    <button
                      type="button"
                      onClick={() => openActionModal(deal, 'commission')}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      <Network className="h-3.5 w-3.5" />
                      {deal.commissioning.vlanId ? 'Edit VLAN / IP Spec' : 'Allocate VLAN / IP & Uplink'}
                    </button>
                  )}

                {scope.canCommissionUat &&
                  (deal.stage === 'Commissioning' || deal.stage === 'PO / Work Order') && (
                    <button
                      type="button"
                      onClick={() => openActionModal(deal, 'uat')}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Complete UAT &amp; Activate Billing
                    </button>
                  )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: KAM MRC / OTC TARGETS & COMMISSION */}
      {subTab === 'kam-targets' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className={`${scope.canManageTargets ? 'xl:col-span-8' : 'xl:col-span-12'} rounded-xl border border-slate-800 bg-[#0d1527] p-5`}>
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">
                MAC &amp; Corporate KAM Performance — MRC/OTC Targets &amp; Commission
              </h3>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-3">KAM Name</th>
                    <th className="py-2 pr-3">Division</th>
                    <th className="py-2 pr-3">MRC Target</th>
                    <th className="py-2 pr-3">Achieved MRC</th>
                    <th className="py-2 pr-3">Achieved OTC</th>
                    <th className="py-2 pr-3">Achievement</th>
                    <th className="py-2">Earned Commission</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {(data?.kamLeaderboard || []).map((row) => (
                    <tr key={row.id} className="text-slate-200">
                      <td className="py-3 pr-3 font-semibold text-white">{row.kamName}</td>
                      <td className="py-3 pr-3 font-mono text-[11px] uppercase text-cyan-300">
                        {row.division}
                      </td>
                      <td className="py-3 pr-3 font-mono tabular-nums">{fmtBdt(row.monthlyMrcTargetBdt)}</td>
                      <td className="py-3 pr-3 font-mono font-bold tabular-nums text-emerald-400">
                        {fmtBdt(row.achievedMrcBdt)}
                      </td>
                      <td className="py-3 pr-3 font-mono tabular-nums">{fmtBdt(row.achievedOtcBdt)}</td>
                      <td className="py-3 pr-3 font-mono tabular-nums">
                        <span className={row.achievementPct >= 100 ? 'text-emerald-400 font-bold' : 'text-amber-300'}>
                          {row.achievementPct}%
                        </span>
                      </td>
                      <td className="py-3 font-mono font-bold tabular-nums text-amber-300">
                        {fmtBdt(row.earnedCommissionBdt)} ({row.commissionPct}%)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {scope.canManageTargets && (
            <form
              onSubmit={handleSaveTarget}
              className="xl:col-span-4 rounded-xl border border-slate-800 bg-[#0d1527] p-5 space-y-3"
            >
              <h3 className="border-b border-slate-800 pb-2.5 text-sm font-bold text-white">
                Set / Update KAM Monthly Target
              </h3>
              <input
                type="text"
                required
                value={tKamName}
                onChange={(e) => setTKamName(e.target.value)}
                placeholder="KAM Full Name *"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <select
                value={tDivision}
                onChange={(e) => setTDivision(e.target.value as MacCorporateDivision)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                <option value="Corporate">Corporate Division</option>
                <option value="MAC">MAC Reseller Division</option>
              </select>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] uppercase text-slate-400">MRC Target (৳)</label>
                  <input
                    type="number"
                    min={10000}
                    value={tMrcTarget}
                    onChange={(e) => setTMrcTarget(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-slate-400">OTC Target (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={tOtcTarget}
                    onChange={(e) => setTOtcTarget(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] uppercase text-slate-400">Commission Rate (%)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={tCommPct}
                  onChange={(e) => setTCommPct(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                />
              </div>
              <button
                type="submit"
                disabled={savingTarget}
                className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                {savingTarget ? 'Saving...' : 'Save Target & Commission Rule'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB 3: 4-ROLE DIVISION ROSTER */}
      {subTab === 'team-roles' && (
        <div className="rounded-xl border border-slate-800 bg-[#0d1527] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-white">4 Specialized MAC &amp; Corporate ISP Roles</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Head Ops &amp; System Admin can create User IDs and set passwords for these 4 specialized roles directly from the Staff &amp; RBAC Manager.
              </p>
            </div>
            {onOpenStaffRbac && (activeRole === 'system' || activeRole === 'admin') && (
              <button
                type="button"
                onClick={onOpenStaffRbac}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                <ShieldCheck className="h-4 w-4" />
                Create / Manage Staff Logins
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {(['mac-marketing', 'mac-engineer', 'corporate-marketing', 'corporate-engineer'] as const).map(
              (tierKey) => {
                const members = (data?.teamRoster || []).filter((m) => m.staffTier === tierKey);
                const info = TIER_LABEL_MAP[tierKey];
                return (
                  <div key={tierKey} className="rounded-lg border border-slate-800 bg-slate-950/70 p-4">
                    <span className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${info.badge}`}>
                      {info.label}
                    </span>
                    <div className="mt-2 font-mono text-lg font-bold text-white">
                      {members.length} assigned
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {tierKey === 'mac-marketing'
                        ? 'Creates MAC Wholesale deals, requests feasibility & records POs.'
                        : tierKey === 'mac-engineer'
                          ? 'Approves MAC feasibility, allocates VLAN/OLT ports & completes UAT.'
                          : tierKey === 'corporate-marketing'
                            ? 'Creates Corporate DIA/MPLS/BGP deals, quotations & records POs.'
                            : 'Approves Corporate feasibility, allocates /29 IP, Dual-Path BGP & UAT.'}
                    </p>
                    {members.length > 0 && (
                      <div className="mt-3 space-y-1 border-t border-slate-800 pt-2">
                        {members.map((m) => (
                          <div key={m.id} className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-slate-200">{m.fullName}</span>
                            <span className="font-mono text-cyan-300">@{m.username}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }
            )}
          </div>
        </div>
      )}

      {/* INLINE ACTION MODAL (FEASIBILITY / PO / COMMISSION / UAT) */}
      {activeAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0d1527] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <div className="font-mono text-[11px] font-bold text-cyan-300">
                  {activeAction.deal.dealCode} • {activeAction.deal.clientCompany}
                </div>
                <h3 className="text-base font-bold text-white">
                  {activeAction.mode === 'feasibility'
                    ? 'Engineer Site Feasibility Survey'
                    : activeAction.mode === 'work-order'
                      ? 'Record Client PO / Work Order'
                      : activeAction.mode === 'commission'
                        ? 'Allocate VLAN, Public IP & Dual-Path Uplink'
                        : 'UAT Speed / Latency Sign-off & Billing Start'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveAction(null)}
                className="text-slate-400 hover:text-white"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            {activeAction.mode === 'feasibility' && (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] uppercase text-slate-400">Nearest Core POP</label>
                    <input
                      type="text"
                      value={fPop}
                      onChange={(e) => setFPop(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase text-slate-400">Fiber / NTTN Carrier</label>
                    <input
                      type="text"
                      value={fNttn}
                      onChange={(e) => setFNttn(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] uppercase text-slate-400">Fiber Dist (m)</label>
                    <input
                      type="number"
                      value={fMeters}
                      onChange={(e) => setFMeters(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase text-slate-400">CAPEX (৳)</label>
                    <input
                      type="number"
                      value={fCapex}
                      onChange={(e) => setFCapex(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase text-slate-400">NTTN/mo (৳)</label>
                    <input
                      type="number"
                      value={fNttnCost}
                      onChange={(e) => setFNttnCost(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={fNotes}
                  onChange={(e) => setFNotes(e.target.value)}
                  placeholder="Survey remarks (core availability, media converter/switch BOM, dual-path route)..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleFeasibilitySubmit('Not Feasible')}
                    className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/25"
                  >
                    Mark Not Feasible
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleFeasibilitySubmit('Feasible')}
                    className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    Approve Feasible
                  </button>
                </div>
              </div>
            )}

            {activeAction.mode === 'work-order' && (
              <form onSubmit={handleWorkOrderSubmit} className="mt-4 space-y-3">
                <div>
                  <label className="block text-[11px] uppercase text-slate-400">PO / Work Order Reference *</label>
                  <input
                    type="text"
                    required
                    value={poRef}
                    onChange={(e) => setPoRef(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] uppercase text-slate-400">Final Agreed MRC (৳/mo)</label>
                    <input
                      type="number"
                      value={poMrc}
                      onChange={(e) => setPoMrc(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase text-slate-400">Final Agreed OTC (৳)</label>
                    <input
                      type="number"
                      value={poOtc}
                      onChange={(e) => setPoOtc(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="rounded-lg bg-indigo-500 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-400"
                  >
                    Confirm PO &amp; Dispatch to Engineering
                  </button>
                </div>
              </form>
            )}

            {activeAction.mode === 'commission' && (
              <form onSubmit={handleCommissionSubmit} className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] uppercase text-slate-400">Dedicated VLAN ID</label>
                    <input
                      type="number"
                      min={2}
                      max={4094}
                      value={cVlan}
                      onChange={(e) => setCVlan(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase text-slate-400">Public IP Block (/29 or /30)</label>
                    <input
                      type="text"
                      value={cPublicIp}
                      onChange={(e) => setCPublicIp(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] uppercase text-slate-400">Primary Uplink / Router</label>
                    <input
                      type="text"
                      required
                      value={cPrimary}
                      onChange={(e) => setCPrimary(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase text-slate-400">Backup Dual-Path Uplink</label>
                    <input
                      type="text"
                      value={cBackup}
                      onChange={(e) => setCBackup(e.target.value)}
                      placeholder="Optional secondary ring"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] uppercase text-slate-400">OLT / Switch Port</label>
                    <input
                      type="text"
                      value={cOltPort}
                      onChange={(e) => setCOltPort(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase text-slate-400">Client BGP ASN (Optional)</label>
                    <input
                      type="text"
                      value={cBgpAsn}
                      onChange={(e) => setCBgpAsn(e.target.value)}
                      placeholder="e.g. AS139422"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="rounded-lg bg-cyan-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                  >
                    Save Commissioning Spec
                  </button>
                </div>
              </form>
            )}

            {activeAction.mode === 'uat' && (
              <form onSubmit={handleUatSubmit} className="mt-4 space-y-3">
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] uppercase text-slate-400">Tested DL (Mbps)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={uDown}
                      onChange={(e) => setUDown(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase text-slate-400">Tested UL (Mbps)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={uUp}
                      onChange={(e) => setUUp(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase text-slate-400">Latency (ms)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={uLatency}
                      onChange={(e) => setULatency(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] uppercase text-slate-400">Client UAT Sign-off Name *</label>
                  <input
                    type="text"
                    required
                    value={uSignedBy}
                    onChange={(e) => setUSignedBy(e.target.value)}
                    placeholder="Client IT Manager / Owner who accepted the link"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="rounded-lg bg-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    Sign Off UAT &amp; Start Recurring Billing
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

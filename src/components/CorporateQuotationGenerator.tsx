import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  FileText,
  MapPin,
  Printer,
  Radio,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { ispApi } from '../api/client';
import { CorporateQuotation, IspProfile, PopStation } from '../types';

interface CorporateQuotationGeneratorProps {
  token: string;
  ispProfile: IspProfile;
  popStations: PopStation[];
  quotations: CorporateQuotation[];
  actorName: string;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const CITY_PRESETS: Array<{ label: string; city: string; lat: number; lng: number }> = [
  { label: 'Motijheel Commercial (Dhaka)', city: 'Dhaka', lat: 23.733, lng: 90.4172 },
  { label: 'Gulshan-2 / Banani (Dhaka)', city: 'Dhaka', lat: 23.7925, lng: 90.4078 },
  { label: 'Uttara Sector-7 (Dhaka)', city: 'Dhaka', lat: 23.8691, lng: 90.4005 },
  { label: 'Agrabad C/A (Chattogram)', city: 'Chattogram', lat: 22.3264, lng: 91.8117 },
  { label: 'Zindabazar (Sylhet)', city: 'Sylhet', lat: 24.8968, lng: 91.8697 },
];

function calcHaversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export const CorporateQuotationGenerator: React.FC<CorporateQuotationGeneratorProps> = ({
  token,
  ispProfile,
  popStations,
  quotations,
  actorName,
  onRefresh,
  onNotify,
}) => {
  const [selectedSavedId, setSelectedSavedId] = useState<string | null>(null);
  const [clientName, setClientName] = useState('Prime Commercial Bank PLC — Gulshan Branch');
  const [contactPerson, setContactPerson] = useState('Tariqul Islam (VP, IT Infrastructure)');
  const [contactPhone, setContactPhone] = useState('01713-442211');
  const [contactEmail, setContactEmail] = useState('it.network@primebank-demo.bd');
  const [branchAddress, setBranchAddress] = useState('Plot 28, Gulshan Avenue, Gulshan-2, Dhaka');
  const [branchCity, setBranchCity] = useState('Dhaka');
  const [branchLat, setBranchLat] = useState('23.7925');
  const [branchLng, setBranchLng] = useState('90.4078');
  const [serviceType, setServiceType] =
    useState<CorporateQuotation['serviceType']>('Bank Branch Redundant');
  const [cirMbps, setCirMbps] = useState('200');
  const [mirMbps, setMirMbps] = useState('300');
  const [contractMonths, setContractMonths] = useState('24');
  const [otcSetupBdt, setOtcSetupBdt] = useState('15000');
  const [monthlyRateBdt, setMonthlyRateBdt] = useState('68000');
  const [vatPct, setVatPct] = useState('5');
  const [aitPct, setAitPct] = useState('10');
  const [slaUptimePct, setSlaUptimePct] = useState('99.95%');
  const [notes, setNotes] = useState(
    'Includes dual-path fiber handoff (Primary Own Fiber + Secondary NTTN backup), BGP /29 public IPv4 block, and 24/7 NOC escalation SLA.'
  );
  const [saving, setSaving] = useState(false);

  const selectedSaved = useMemo(
    () => quotations.find((q) => q.id === selectedSavedId) || null,
    [quotations, selectedSavedId]
  );

  // Real-time feasibility + VAT/AIT preview for live draft
  const livePreview = useMemo<CorporateQuotation>(() => {
    if (selectedSaved) return selectedSaved;

    const lat = Number(branchLat) || 23.7925;
    const lng = Number(branchLng) || 90.4078;
    const geoPops = popStations.filter(
      (p) => typeof p.latitude === 'number' && typeof p.longitude === 'number'
    );
    let nearestPop = geoPops[0] || popStations[0];
    let nearestDistKm = 0.85;
    if (geoPops.length > 0) {
      nearestDistKm = calcHaversineKm(lat, lng, geoPops[0].latitude!, geoPops[0].longitude!);
      for (const pop of geoPops.slice(1)) {
        const d = calcHaversineKm(lat, lng, pop.latitude!, pop.longitude!);
        if (d < nearestDistKm) {
          nearestDistKm = d;
          nearestPop = pop;
        }
      }
    }

    const feasibilityStatus: CorporateQuotation['feasibilityStatus'] =
      nearestDistKm <= 1.5
        ? 'Feasible — Direct POP'
        : nearestDistKm <= 15
          ? 'Feasible via NTTN'
          : 'Field Survey Required';
    const recommendedCarrier: CorporateQuotation['recommendedCarrier'] =
      nearestDistKm <= 1.5
        ? 'Own Overhead/Underground Core'
        : nearestDistKm <= 8
          ? 'Summit Communications (NTTN)'
          : 'Fiber@Home (NTTN)';
    const estimatedLeadTimeDays = nearestDistKm <= 1.5 ? 2 : nearestDistKm <= 15 ? 5 : 10;

    const cleanMonthly = Math.max(0, Math.round(Number(monthlyRateBdt) || 0));
    const cleanOtc = Math.max(0, Math.round(Number(otcSetupBdt) || 0));
    const vPct = Math.max(0, Math.min(50, Number(vatPct) || 0));
    const aPct = Math.max(0, Math.min(50, Number(aitPct) || 0));
    const vatAmountBdt = Math.round((cleanMonthly * vPct) / 100);
    const aitAmountBdt = Math.round((cleanMonthly * aPct) / 100);
    const monthlyTotalBdt = cleanMonthly + vatAmountBdt + aitAmountBdt;

    return {
      id: 'draft-preview',
      quoteNo: `FC-QT-2026-DRAFT`,
      clientName: clientName || 'Corporate Prospect',
      contactPerson: contactPerson || 'IT Representative',
      contactPhone: contactPhone || '—',
      contactEmail: contactEmail || undefined,
      branchAddress: branchAddress || '—',
      branchCity: branchCity || 'Dhaka',
      branchLat: lat,
      branchLng: lng,
      serviceType,
      cirMbps: Math.max(1, Math.round(Number(cirMbps) || 100)),
      mirMbps: Math.max(1, Math.round(Number(mirMbps) || 100)),
      contractMonths: Math.max(1, Math.round(Number(contractMonths) || 12)),
      otcSetupBdt: cleanOtc,
      monthlyRateBdt: cleanMonthly,
      vatPct: vPct,
      aitPct: aPct,
      vatAmountBdt,
      aitAmountBdt,
      monthlyTotalBdt,
      firstMonthPayableBdt: monthlyTotalBdt + cleanOtc,
      nearestPopId: nearestPop?.id || 'pop-1',
      nearestPopCode: nearestPop?.code || 'DHK-CORE-01',
      nearestPopName: nearestPop?.name || 'Dhaka Core POP',
      nearestPopDistanceKm: nearestDistKm,
      recommendedCarrier,
      feasibilityStatus,
      estimatedLeadTimeDays,
      slaUptimePct: slaUptimePct || '99.90%',
      preparedByName: actorName,
      preparedByCode: 'CORP-SALES',
      notes: notes || undefined,
      createdAt: new Date().toISOString(),
    };
  }, [
    selectedSaved,
    branchLat,
    branchLng,
    popStations,
    monthlyRateBdt,
    otcSetupBdt,
    vatPct,
    aitPct,
    clientName,
    contactPerson,
    contactPhone,
    contactEmail,
    branchAddress,
    branchCity,
    serviceType,
    cirMbps,
    mirMbps,
    contractMonths,
    slaUptimePct,
    actorName,
    notes,
  ]);

  const handleSaveQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await ispApi.createCorporateQuotation(token, {
        clientName: clientName.trim(),
        contactPerson: contactPerson.trim(),
        contactPhone: contactPhone.trim(),
        contactEmail: contactEmail.trim() || undefined,
        branchAddress: branchAddress.trim(),
        branchCity: branchCity.trim() || 'Dhaka',
        branchLat: Number(branchLat),
        branchLng: Number(branchLng),
        serviceType,
        cirMbps: Number(cirMbps),
        mirMbps: Number(mirMbps),
        contractMonths: Number(contractMonths),
        otcSetupBdt: Number(otcSetupBdt) || 0,
        monthlyRateBdt: Number(monthlyRateBdt),
        vatPct: Number(vatPct),
        aitPct: Number(aitPct),
        slaUptimePct: slaUptimePct.trim() || '99.90%',
        notes: notes.trim() || undefined,
      });
      onNotify(res.message, 'success');
      setSelectedSavedId(res.quotation.id);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save quotation.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Screen Header */}
      <div className="no-print flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-cyan-400">
            Corporate Sales & Carrier Engineering
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            Corporate Quotation & Technical Feasibility PDF Generator
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Instant branded quotation sheets with VAT/AIT tax breakdown and automated nearest POP / NTTN distance feasibility.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedSaved && (
            <button
              type="button"
              onClick={() => setSelectedSavedId(null)}
              className="rounded-lg border border-slate-700 bg-[#0d1526] px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              + New Draft Quote
            </button>
          )}
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400"
          >
            <Printer className="h-4 w-4" />
            Print / Export Branded PDF
          </button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left: Input Builder (hidden when printing) */}
        <form
          onSubmit={handleSaveQuotation}
          className="no-print space-y-4 rounded-xl border border-slate-800 bg-[#0d1526] p-5 xl:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Building2 className="h-4 w-4 text-cyan-400" />
              Lead Details & Pricing Builder
            </div>
            <span className="font-mono text-[11px] text-slate-400">Live Haversine POP Check</span>
          </div>

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Corporate / Bank Client Name *</span>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => {
                  setSelectedSavedId(null);
                  setClientName(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Contact Person *</span>
                <input
                  type="text"
                  required
                  value={contactPerson}
                  onChange={(e) => {
                    setSelectedSavedId(null);
                    setContactPerson(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Contact Phone *</span>
                <input
                  type="text"
                  required
                  value={contactPhone}
                  onChange={(e) => {
                    setSelectedSavedId(null);
                    setContactPhone(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Branch / Office Address *</span>
              <input
                type="text"
                required
                value={branchAddress}
                onChange={(e) => {
                  setSelectedSavedId(null);
                  setBranchAddress(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </label>

            {/* Quick GPS Presets */}
            <div className="space-y-1.5">
              <span className="text-xs text-slate-400">Branch GPS Location (Nearest POP / NTTN Check)</span>
              <div className="flex flex-wrap gap-1.5">
                {CITY_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setSelectedSavedId(null);
                      setBranchCity(preset.city);
                      setBranchLat(String(preset.lat));
                      setBranchLng(String(preset.lng));
                    }}
                    className="rounded border border-slate-700 bg-[#090f1d] px-2 py-1 text-[10px] text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={branchCity}
                  onChange={(e) => {
                    setSelectedSavedId(null);
                    setBranchCity(e.target.value);
                  }}
                  placeholder="City"
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={branchLat}
                  onChange={(e) => {
                    setSelectedSavedId(null);
                    setBranchLat(e.target.value);
                  }}
                  placeholder="Lat"
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
                <input
                  type="number"
                  step="0.0001"
                  required
                  value={branchLng}
                  onChange={(e) => {
                    setSelectedSavedId(null);
                    setBranchLng(e.target.value);
                  }}
                  placeholder="Lng"
                  className="rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Service Architecture</span>
                <select
                  value={serviceType}
                  onChange={(e) => {
                    setSelectedSavedId(null);
                    setServiceType(e.target.value as CorporateQuotation['serviceType']);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                >
                  <option value="Corporate DIA">Corporate DIA (1:1)</option>
                  <option value="Bank Branch Redundant">Bank Branch Redundant</option>
                  <option value="Point-to-Point Data">Point-to-Point Data</option>
                  <option value="Dedicated BDIX + IIG">Dedicated BDIX + IIG</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">SLA Uptime Guarantee</span>
                <input
                  type="text"
                  value={slaUptimePct}
                  onChange={(e) => {
                    setSelectedSavedId(null);
                    setSlaUptimePct(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">CIR (Mbps) *</span>
                <input
                  type="number"
                  min={1}
                  required
                  value={cirMbps}
                  onChange={(e) => {
                    setSelectedSavedId(null);
                    setCirMbps(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">MIR Burst (Mbps)</span>
                <input
                  type="number"
                  min={1}
                  value={mirMbps}
                  onChange={(e) => {
                    setSelectedSavedId(null);
                    setMirMbps(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Term (Months)</span>
                <input
                  type="number"
                  min={1}
                  value={contractMonths}
                  onChange={(e) => {
                    setSelectedSavedId(null);
                    setContractMonths(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Monthly MRC (BDT) *</span>
                <input
                  type="number"
                  min={500}
                  required
                  value={monthlyRateBdt}
                  onChange={(e) => {
                    setSelectedSavedId(null);
                    setMonthlyRateBdt(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">One-Time Setup / OTC (BDT)</span>
                <input
                  type="number"
                  min={0}
                  value={otcSetupBdt}
                  onChange={(e) => {
                    setSelectedSavedId(null);
                    setOtcSetupBdt(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">VAT (%) — NBR ISP Slab</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={vatPct}
                  onChange={(e) => {
                    setSelectedSavedId(null);
                    setVatPct(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">AIT / Source Tax (%)</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={aitPct}
                  onChange={(e) => {
                    setSelectedSavedId(null);
                    setAitPct(e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Technical Scope & SLA Remarks</span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => {
                  setSelectedSavedId(null);
                  setNotes(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving Official Quote...' : 'Save Quotation & Generate Official Ref No'}
          </button>
        </form>

        {/* Right: Branded Printable Corporate Quotation & Technical Feasibility PDF Sheet */}
        <div className="xl:col-span-7">
          <div className="rounded-xl border border-slate-300 bg-white p-7 text-slate-900 shadow-sm print:border-0 print:p-0 print:shadow-none">
            {/* Branded Letterhead */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
              <div>
                <div className="font-mono text-[11px] font-bold uppercase tracking-widest text-cyan-700">
                  Commercial Proposal & Technical Feasibility Report
                </div>
                <h3 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight text-slate-950">
                  {ispProfile.companyName}
                </h3>
                <p className="text-xs text-slate-600">
                  Hotline: {ispProfile.hotline} · {ispProfile.supportEmail} · {ispProfile.portalUrl}
                </p>
              </div>
              <div className="text-right font-mono text-xs">
                <div className="text-sm font-bold text-slate-950">{livePreview.quoteNo}</div>
                <div className="text-slate-600">
                  Date: {new Date(livePreview.createdAt).toLocaleDateString('en-GB')}
                </div>
                <div className="text-slate-600">Valid: 30 Days</div>
              </div>
            </div>

            {/* Client & Service Meta */}
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Prepared For
                </div>
                <div className="mt-1 text-sm font-bold text-slate-950">{livePreview.clientName}</div>
                <div className="mt-0.5 text-slate-700">Attn: {livePreview.contactPerson}</div>
                <div className="font-mono text-slate-600">
                  {livePreview.contactPhone}
                  {livePreview.contactEmail ? ` · ${livePreview.contactEmail}` : ''}
                </div>
                <div className="mt-1 text-slate-600">{livePreview.branchAddress}</div>
              </div>

              {/* Technical Feasibility Block */}
              <div className="rounded-lg border border-cyan-200 bg-cyan-50/70 p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-800">
                    Nearest POP & NTTN Feasibility
                  </span>
                  <span className="font-mono text-[11px] font-bold text-emerald-700">
                    {livePreview.feasibilityStatus}
                  </span>
                </div>
                <div className="mt-1.5 space-y-1 text-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Nearest POP Node:</span>
                    <span className="font-mono font-semibold">
                      {livePreview.nearestPopCode} ({livePreview.nearestPopName})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Aerial / Fiber Distance:</span>
                    <span className="font-mono font-bold text-cyan-900 tabular-nums">
                      {livePreview.nearestPopDistanceKm} km
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Transmission Carrier:</span>
                    <span className="font-semibold">{livePreview.recommendedCarrier}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Deployment Lead Time:</span>
                    <span className="font-mono font-semibold">
                      {livePreview.estimatedLeadTimeDays} Business Days · SLA {livePreview.slaUptimePct}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Pricing & VAT/AIT Breakdown Table */}
            <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100 font-mono text-[11px] uppercase text-slate-700">
                    <th className="px-3.5 py-2.5">Description & Specification</th>
                    <th className="px-3.5 py-2.5 text-right">Capacity / Term</th>
                    <th className="px-3.5 py-2.5 text-right">Amount (BDT)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="px-3.5 py-3">
                      <div className="font-semibold text-slate-900">{livePreview.serviceType}</div>
                      <div className="text-[11px] text-slate-600">
                        Dedicated Optical Hand-off · GPS {livePreview.branchLat.toFixed(4)}, {livePreview.branchLng.toFixed(4)}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono tabular-nums text-slate-700">
                      {livePreview.cirMbps} Mbps CIR / {livePreview.mirMbps} Mbps MIR · {livePreview.contractMonths}m
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      ৳{livePreview.monthlyRateBdt.toLocaleString()}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 text-slate-700">
                      Value Added Tax (VAT @ {livePreview.vatPct}%) — Mushak 6.3 Compliant
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-slate-500">Monthly</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-900">
                      ৳{livePreview.vatAmountBdt.toLocaleString()}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 text-slate-700">
                      Advance Income Tax (AIT @ {livePreview.aitPct}%)
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-slate-500">Monthly</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-900">
                      ৳{livePreview.aitAmountBdt.toLocaleString()}
                    </td>
                  </tr>
                  <tr className="bg-slate-50 font-semibold">
                    <td className="px-3.5 py-2.5 text-slate-950" colSpan={2}>
                      Total Monthly Recurring Charge (MRC incl. VAT & AIT)
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-sm font-bold tabular-nums text-slate-950">
                      ৳{livePreview.monthlyTotalBdt.toLocaleString()}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2.5 text-slate-700">
                      One-Time Installation, Fiber Drop & Media Converter / Router OTC
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-slate-500">One-Time</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-900">
                      ৳{livePreview.otcSetupBdt.toLocaleString()}
                    </td>
                  </tr>
                  <tr className="bg-slate-900 text-white">
                    <td className="px-3.5 py-3 font-bold" colSpan={2}>
                      First Month Grand Payable (MRC + VAT + AIT + OTC)
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono text-base font-extrabold tabular-nums">
                      ৳{livePreview.firstMonthPayableBdt.toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {livePreview.notes && (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                <span className="font-semibold text-slate-900">Engineering & SLA Notes: </span>
                {livePreview.notes}
              </div>
            )}

            {/* Signature Strip */}
            <div className="mt-7 grid grid-cols-2 gap-8 border-t border-slate-200 pt-4 text-xs text-slate-600">
              <div>
                <div className="font-semibold text-slate-900">Prepared & Verified By</div>
                <div className="mt-1">{livePreview.preparedByName}</div>
                <div className="font-mono text-[11px] text-slate-500">
                  Ref: {livePreview.preparedByCode} · {ispProfile.companyName}
                </div>
              </div>
              <div className="text-right">
                <div className="font-semibold text-slate-900">Client Acceptance Signature</div>
                <div className="mt-4 border-t border-dashed border-slate-400 pt-1 text-[11px]">
                  Authorized Signatory & Company Seal
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Saved Quotations History */}
      <section className="no-print rounded-xl border border-slate-800 bg-[#0d1526] p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <FileText className="h-4 w-4 text-cyan-400" />
            Issued Corporate Quotations ({quotations.length})
          </div>
          <span className="text-xs text-slate-400">Click any quotation to load into the PDF sheet above</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 font-mono text-[11px] uppercase text-slate-400">
                <th className="py-2.5 pr-3">Quote No</th>
                <th className="py-2.5 pr-3">Corporate / Bank Client</th>
                <th className="py-2.5 pr-3">Capacity</th>
                <th className="py-2.5 pr-3">Nearest POP & Feasibility</th>
                <th className="py-2.5 pr-3 text-right">Monthly Total (incl. VAT/AIT)</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {quotations.map((q) => (
                <tr
                  key={q.id}
                  className={`hover:bg-slate-800/30 ${selectedSavedId === q.id ? 'bg-cyan-500/10' : ''}`}
                >
                  <td className="py-2.5 pr-3 font-mono font-bold text-cyan-300">{q.quoteNo}</td>
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-slate-100">{q.clientName}</div>
                    <div className="text-[11px] text-slate-400">
                      {q.contactPerson} · {q.branchCity}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-slate-200 tabular-nums">
                    {q.cirMbps} Mbps CIR · {q.serviceType}
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="inline-flex items-center gap-1.5 text-emerald-400">
                      <Radio className="h-3.5 w-3.5" />
                      <span className="font-mono">{q.nearestPopCode}</span>
                      <span className="text-slate-400">({q.nearestPopDistanceKm} km)</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {q.feasibilityStatus} · {q.recommendedCarrier}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono font-bold text-slate-100 tabular-nums">
                    ৳{q.monthlyTotalBdt.toLocaleString()}/mo
                    <div className="text-[10px] font-normal text-slate-400">
                      VAT {q.vatPct}% · AIT {q.aitPct}%
                    </div>
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedSavedId(q.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      View PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

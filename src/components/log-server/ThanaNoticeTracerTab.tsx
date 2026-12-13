import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Globe,
  HardDrive,
  MapPin,
  Network,
  Phone,
  Printer,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import type { NatDemoPreset, NatTraceCorrelationResult } from './types';
import { exportOfficialPoliceResponsePdf, formatTimestampForZone } from './policeReportExport';

interface ThanaNoticeTracerTabProps {
  presets: NatDemoPreset[];
  companyName: string;
  ispLicense?: string;
  ispAddress?: string;
  ispHotline?: string;
  actorName?: string;
  incidentDateTimeLocal: string;
  onChangeIncidentDateTimeLocal: (val: string) => void;
  timezoneMode: 'Asia/Dhaka' | 'UTC';
  onChangeTimezoneMode: (tz: 'Asia/Dhaka' | 'UTC') => void;
  toleranceMinutes: number;
  onChangeToleranceMinutes: (mins: number) => void;
  publicIp: string;
  onChangePublicIp: (val: string) => void;
  sourcePort: string;
  onChangeSourcePort: (val: string) => void;
  destinationIp: string;
  onChangeDestinationIp: (val: string) => void;
  requestingAgency: string;
  onChangeRequestingAgency: (val: string) => void;
  caseReference: string;
  onChangeCaseReference: (val: string) => void;
  tracing: boolean;
  traceError: string | null;
  traceResult: NatTraceCorrelationResult | null;
  onRunTrace: () => void;
  onApplyPreset: (preset: NatDemoPreset) => void;
}

export const ThanaNoticeTracerTab: React.FC<ThanaNoticeTracerTabProps> = ({
  presets,
  companyName,
  ispLicense,
  ispAddress,
  ispHotline,
  actorName,
  incidentDateTimeLocal,
  onChangeIncidentDateTimeLocal,
  timezoneMode,
  onChangeTimezoneMode,
  toleranceMinutes,
  onChangeToleranceMinutes,
  publicIp,
  onChangePublicIp,
  sourcePort,
  onChangeSourcePort,
  destinationIp,
  onChangeDestinationIp,
  requestingAgency,
  onChangeRequestingAgency,
  caseReference,
  onChangeCaseReference,
  tracing,
  traceError,
  traceResult,
  onRunTrace,
  onApplyPreset,
}) => {
  const [printModalOpen, setPrintModalOpen] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onRunTrace();
  };

  const handleExportPdf = () => {
    if (!traceResult || !traceResult.matched) return;
    exportOfficialPoliceResponsePdf({
      trace: traceResult,
      companyName,
      licenseNumber: ispLicense,
      ispAddress,
      ispHotline,
      preparedBy: actorName,
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Primary Law Enforcement / Thana Notice Search Form */}
      <form onSubmit={handleSubmit} className="neu-obsidian-frame rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-white">
              Law Enforcement / Thana Notice IP Tracer
            </h3>
            <p className="text-xs text-slate-400">
              Enter the Public IP, Source Port, and Incident Date/Time from a Thana / CTTC / BTRC requisition notice to correlate NAT translation, RADIUS session, and subscriber NID automatically.
            </p>
          </div>

          {/* Timezone Switcher: Asia/Dhaka UTC+6 | UTC */}
          <div
            className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-[#060a14] p-1"
            role="group"
            aria-label="Incident timestamp timezone"
          >
            {(['Asia/Dhaka', 'UTC'] as const).map((tz) => (
              <button
                key={tz}
                type="button"
                onClick={() => onChangeTimezoneMode(tz)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                  timezoneMode === tz
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {tz === 'Asia/Dhaka' ? 'Asia/Dhaka (UTC+6)' : 'UTC (GMT+0)'}
              </button>
            ))}
          </div>
        </div>

        {/* Quick 1-Click Realistic Demo Notice Presets */}
        {presets.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-slate-400">
              Instant Test Presets (Linked to Live Sample PPPoE Subscribers):
            </div>
            <div className="flex flex-wrap gap-2">
              {presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className="glass-noc-btn rounded-xl px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-cyan-200 whitespace-nowrap cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Primary Query Inputs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Incident Date &amp; Time ({timezoneMode === 'Asia/Dhaka' ? 'UTC+6' : 'UTC'})
            </label>
            <div className="neu-obsidian-well rounded-xl px-3 py-2.5 flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-cyan-400" />
              <input
                type="datetime-local"
                step="1"
                required
                value={incidentDateTimeLocal}
                onChange={(e) => onChangeIncidentDateTimeLocal(e.target.value)}
                className="w-full bg-transparent font-mono text-xs text-white focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Public IP Address
            </label>
            <div className="neu-obsidian-well rounded-xl px-3 py-2.5 flex items-center gap-2">
              <Globe className="h-4 w-4 shrink-0 text-amber-400" />
              <input
                type="text"
                required
                value={publicIp}
                onChange={(e) => onChangePublicIp(e.target.value)}
                placeholder="e.g. 103.148.22.14"
                className="w-full bg-transparent font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Source Port (TCP/UDP)
            </label>
            <div className="neu-obsidian-well rounded-xl px-3 py-2.5 flex items-center gap-2">
              <Network className="h-4 w-4 shrink-0 text-emerald-400" />
              <input
                type="number"
                required
                min={1}
                max={65535}
                value={sourcePort}
                onChange={(e) => onChangeSourcePort(e.target.value)}
                placeholder="e.g. 45210"
                className="w-full bg-transparent font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Tolerance Window
            </label>
            <div className="neu-obsidian-well rounded-xl px-3 py-2.5">
              <select
                value={toleranceMinutes}
                onChange={(e) => onChangeToleranceMinutes(Number(e.target.value))}
                className="w-full bg-transparent font-mono text-xs text-white focus:outline-none"
              >
                <option value={1} className="bg-[#0b1120]">±1 minute (Exact)</option>
                <option value={5} className="bg-[#0b1120]">±5 minutes (Standard BTRC)</option>
                <option value={15} className="bg-[#0b1120]">±15 minutes (Clock Drift)</option>
                <option value={30} className="bg-[#0b1120]">±30 minutes (Broad)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Optional Official Notice Metadata */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">
              Requesting Agency / Thana (Optional)
            </label>
            <div className="neu-obsidian-well rounded-xl px-3 py-2">
              <input
                type="text"
                value={requestingAgency}
                onChange={(e) => onChangeRequestingAgency(e.target.value)}
                placeholder="e.g. CTTC Cyber Crime Unit, DMP"
                className="w-full bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">
              Notice / GD / Case Reference (Optional)
            </label>
            <div className="neu-obsidian-well rounded-xl px-3 py-2">
              <input
                type="text"
                value={caseReference}
                onChange={(e) => onChangeCaseReference(e.target.value)}
                placeholder="e.g. DMP/CYB/2026/4108"
                className="w-full bg-transparent font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">
              Destination IP Filter (Optional)
            </label>
            <div className="neu-obsidian-well rounded-xl px-3 py-2">
              <input
                type="text"
                value={destinationIp}
                onChange={(e) => onChangeDestinationIp(e.target.value)}
                placeholder="e.g. 157.240.229.35"
                className="w-full bg-transparent font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none tabular-nums"
              />
            </div>
          </div>
        </div>

        {traceError && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/35 px-4 py-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{traceError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-slate-400">
            Correlation pipeline queries NAT Syslog → RADIUS <span className="font-mono text-slate-300">radacct</span> → Subscriber KYC/NID database.
          </div>
          <button
            type="submit"
            disabled={tracing}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60 transition whitespace-nowrap cursor-pointer"
          >
            <Search className="h-4 w-4" />
            <span>{tracing ? 'Running 3-Step Correlation...' : 'Run 3-Step IP Trace'}</span>
          </button>
        </div>
      </form>

      {/* 2. Empty / No-Match Result State */}
      {traceResult && !traceResult.matched && (
        <div className="neu-obsidian-frame rounded-2xl p-6 text-center space-y-3 border border-amber-500/30">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-500/10 text-amber-300">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h4 className="text-base font-bold text-white">
              No Matching NAT Translation Found
            </h4>
            <p className="mx-auto max-w-xl text-xs text-slate-400 leading-relaxed">
              Searched <span className="font-mono text-slate-200">{traceResult.query.publicIp}:{traceResult.query.sourcePort}</span> between{' '}
              <span className="font-mono text-slate-200">
                {formatTimestampForZone(traceResult.searchedWindow.windowStartUtc, traceResult.searchedWindow.timezoneUsed)}
              </span>{' '}
              and{' '}
              <span className="font-mono text-slate-200">
                {formatTimestampForZone(traceResult.searchedWindow.windowEndUtc, traceResult.searchedWindow.timezoneUsed)}
              </span>{' '}
              ({traceResult.dataSource}). Try widening the tolerance window to ±15m, checking UTC vs Asia/Dhaka timezone, or selecting one of the instant test presets above.
            </p>
          </div>
        </div>
      )}

      {/* 3. Matched 3-Step Correlation Output & Official Police Response Actions */}
      {traceResult && traceResult.matched && traceResult.step1NatHit && (
        <div className="space-y-5">
          {/* Action Banner */}
          <div className="glass-noc-card rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 border border-emerald-500/35">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-300 font-semibold">
                  <span>3-Step Correlation Confirmed</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-300">{traceResult.reportRefNo}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-400">{traceResult.dataSource}</span>
                </div>
                <h4 className="mt-0.5 text-sm sm:text-base font-bold text-white">
                  {traceResult.query.publicIp}:{traceResult.query.sourcePort} → Private{' '}
                  <span className="font-mono text-cyan-300">{traceResult.step1NatHit.privateIp}</span> → PPPoE{' '}
                  <span className="font-mono text-amber-300">
                    {traceResult.step2RadacctSession?.pppoeUsername}
                  </span>
                </h4>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPrintModalOpen(true)}
                className="glass-noc-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5 text-cyan-300" />
                <span>Print Official Police Response</span>
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition whitespace-nowrap cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Official PDF</span>
              </button>
            </div>
          </div>

          {/* 3-Step Visual Correlation Cards */}
          <div className="grid gap-5 lg:grid-cols-3">
            {/* STEP 1: NAT Syslog Match */}
            <div className="neu-obsidian-frame rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                <div>
                  <div className="font-mono text-[11px] font-semibold text-cyan-300">
                    Step 01 · Syslog / NAT Hit
                  </div>
                  <h5 className="text-sm font-bold text-white">CGNAT Port Translation</h5>
                </div>
                <HardDrive className="h-4 w-4 text-cyan-400" />
              </div>

              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Matched Private IP:Port</dt>
                  <dd className="font-mono font-bold text-cyan-300 tabular-nums">
                    {traceResult.step1NatHit.privateIp}:{traceResult.step1NatHit.privatePort}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Public IP:Source Port</dt>
                  <dd className="font-mono font-semibold text-white tabular-nums">
                    {traceResult.step1NatHit.publicIp}:{traceResult.step1NatHit.publicPort}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Destination IP:Port</dt>
                  <dd className="font-mono text-slate-200 tabular-nums">
                    {traceResult.step1NatHit.destinationIp}:{traceResult.step1NatHit.destinationPort}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Protocol / Action</dt>
                  <dd className="font-mono text-amber-300">
                    {traceResult.step1NatHit.protocol} / {traceResult.step1NatHit.natAction}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Edge NAT Router</dt>
                  <dd className="font-mono text-slate-200">{traceResult.step1NatHit.routerName}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Log Time (BST)</dt>
                  <dd className="font-mono text-[11px] text-slate-200 tabular-nums text-right">
                    {formatTimestampForZone(traceResult.step1NatHit.timestampUtc, 'Asia/Dhaka')}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Clock Delta</dt>
                  <dd className="font-mono text-emerald-300 tabular-nums">
                    ±{traceResult.step1NatHit.timeDeltaSeconds}s
                  </dd>
                </div>
              </dl>

              <div className="rounded-xl border border-slate-800 bg-[#060a14] p-2.5 font-mono text-[10px] text-slate-400 break-all leading-relaxed">
                {traceResult.step1NatHit.rawSyslog}
              </div>
            </div>

            {/* STEP 2: RADIUS Accounting (radacct) Cross-Reference */}
            <div className="neu-obsidian-frame rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                <div>
                  <div className="font-mono text-[11px] font-semibold text-amber-300">
                    Step 02 · RADIUS Accounting (radacct)
                  </div>
                  <h5 className="text-sm font-bold text-white">PPPoE Session &amp; Router MAC</h5>
                </div>
                <ShieldCheck className="h-4 w-4 text-amber-400" />
              </div>

              {traceResult.step2RadacctSession ? (
                <dl className="space-y-2.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">PPPoE Username</dt>
                    <dd className="font-mono font-bold text-amber-300">
                      {traceResult.step2RadacctSession.pppoeUsername}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Router / CPE MAC</dt>
                    <dd className="font-mono font-bold text-white tabular-nums">
                      {traceResult.step2RadacctSession.callingStationId}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Framed Private IP</dt>
                    <dd className="font-mono text-cyan-300 tabular-nums">
                      {traceResult.step2RadacctSession.framedIpAddress}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Acct-Session-ID</dt>
                    <dd className="font-mono text-slate-200 tabular-nums">
                      {traceResult.step2RadacctSession.acctSessionId}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">NAS IP &amp; VLAN</dt>
                    <dd className="font-mono text-slate-200 tabular-nums">
                      {traceResult.step2RadacctSession.nasIpAddress} · VLAN {traceResult.step2RadacctSession.vlanId}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Session Start</dt>
                    <dd className="font-mono text-[11px] text-slate-200 tabular-nums text-right">
                      {formatTimestampForZone(traceResult.step2RadacctSession.startTime, 'Asia/Dhaka')}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Session Status</dt>
                    <dd className="font-mono text-emerald-300">
                      {traceResult.step2RadacctSession.sessionStatus}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">Traffic (Down / Up)</dt>
                    <dd className="font-mono text-slate-200 tabular-nums">
                      {traceResult.step2RadacctSession.inputOctetsMb.toFixed(1)} MB /{' '}
                      {traceResult.step2RadacctSession.outputOctetsMb.toFixed(1)} MB
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="text-xs text-slate-400">No historical RADIUS session linked to this Private IP.</p>
              )}
            </div>

            {/* STEP 3: Linked Customer Profile Card (KYC & NID) */}
            <div className="neu-obsidian-frame rounded-2xl p-5 space-y-4 border border-emerald-500/30">
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
                <div>
                  <div className="font-mono text-[11px] font-semibold text-emerald-300">
                    Step 03 · Verified Customer KYC
                  </div>
                  <h5 className="text-sm font-bold text-white">Linked Subscriber Profile</h5>
                </div>
                <UserCheck className="h-4 w-4 text-emerald-400" />
              </div>

              {traceResult.step3CustomerProfile ? (
                <div className="space-y-3">
                  <div>
                    <div className="text-base font-bold text-white">
                      {traceResult.step3CustomerProfile.fullName}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono text-cyan-300">{traceResult.step3CustomerProfile.userId}</span>
                      <span aria-hidden="true">·</span>
                      <span>{traceResult.step3CustomerProfile.packageName} ({traceResult.step3CustomerProfile.speedMbps} Mbps)</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          traceResult.step3CustomerProfile.status === 'Active'
                            ? 'font-semibold text-emerald-300'
                            : 'font-semibold text-amber-300'
                        }
                      >
                        {traceResult.step3CustomerProfile.status}
                      </span>
                    </div>
                  </div>

                  <dl className="space-y-2.5 border-t border-slate-800/80 pt-3 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">NID Number</dt>
                      <dd className="font-mono font-bold text-amber-300 tabular-nums">
                        {traceResult.step3CustomerProfile.nidNumber}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400 inline-flex items-center gap-1">
                        <Phone className="h-3 w-3 text-slate-500" />
                        <span>Mobile</span>
                      </dt>
                      <dd className="font-mono text-white tabular-nums">
                        {traceResult.step3CustomerProfile.phone}
                      </dd>
                    </div>
                    <div className="space-y-1">
                      <dt className="text-slate-400 inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-slate-500" />
                        <span>Full Installation Address</span>
                      </dt>
                      <dd className="text-slate-200 leading-snug">
                        {traceResult.step3CustomerProfile.address}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2 pt-1 border-t border-slate-800/70">
                      <dt className="text-slate-400">POP / OLT / PON</dt>
                      <dd className="font-mono text-[11px] text-slate-300 text-right">
                        {traceResult.step3CustomerProfile.popName} · {traceResult.step3CustomerProfile.ponPort}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-400">ONU MAC</dt>
                      <dd className="font-mono text-[11px] text-slate-300 tabular-nums">
                        {traceResult.step3CustomerProfile.onuMac}
                      </dd>
                    </div>
                  </dl>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-amber-200">
                  Private IP &amp; PPPoE session resolved, but no customer KYC card is linked yet in Subscribers directory.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. Printable Formal Law Enforcement Compliance Sheet Modal */}
      {printModalOpen && traceResult && traceResult.matched && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="print-only-sheet relative w-full max-w-3xl rounded-2xl border border-slate-700 bg-white text-slate-900 shadow-2xl overflow-hidden my-auto">
            {/* Modal Controls (hidden on print) */}
            <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-100 px-5 py-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <FileText className="h-4 w-4 text-slate-600" />
                <span>Official Law Enforcement / Thana Compliance Response Preview</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print Now</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintModalOpen(false)}
                  aria-label="Close report preview"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Formal A4 Compliance Report Content */}
            <div className="p-6 sm:p-8 space-y-5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight text-slate-950 uppercase">
                    {companyName}
                  </h2>
                  <p className="text-[11px] font-semibold text-slate-600">
                    OFFICIAL BTRC IPDR &amp; NAT SUBSCRIBER IDENTIFICATION REPORT
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {ispAddress || 'Dhaka, Bangladesh'} · Hotline: {ispHotline || '+880 1700-009900'} · License: {ispLicense || 'ISP-NAT-2026-BD'}
                  </p>
                </div>
                <div className="text-right font-mono text-[11px]">
                  <div className="font-bold text-slate-900">{traceResult.reportRefNo}</div>
                  <div className="text-slate-600">
                    {formatTimestampForZone(traceResult.generatedAtUtc, 'Asia/Dhaka')}
                  </div>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div>
                  <span className="font-semibold text-slate-600">To / Requesting Authority: </span>
                  <span className="font-bold text-slate-900">
                    {traceResult.query.requestingAgency || 'Cyber Crime Investigation Unit / Officer-in-Charge'}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Notice / Case Ref: </span>
                  <span className="font-mono font-bold text-slate-900">
                    {traceResult.query.caseReference || 'Official Written Requisition'}
                  </span>
                </div>
              </div>

              {/* Subscriber Identity Table */}
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-800">
                  1. Verified Subscriber KYC &amp; NID Details
                </h3>
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <tbody>
                    <tr className="border-b border-slate-200">
                      <td className="w-48 bg-slate-50 px-3 py-2 font-semibold text-slate-700">Customer Full Name</td>
                      <td className="px-3 py-2 font-bold text-slate-950">{traceResult.step3CustomerProfile?.fullName || 'N/A'}</td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="bg-slate-50 px-3 py-2 font-semibold text-slate-700">National ID (NID)</td>
                      <td className="px-3 py-2 font-mono font-bold text-slate-950">{traceResult.step3CustomerProfile?.nidNumber || 'N/A'}</td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="bg-slate-50 px-3 py-2 font-semibold text-slate-700">Phone Number</td>
                      <td className="px-3 py-2 font-mono text-slate-900">{traceResult.step3CustomerProfile?.phone || 'N/A'}</td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="bg-slate-50 px-3 py-2 font-semibold text-slate-700">Installation Address</td>
                      <td className="px-3 py-2 text-slate-900">{traceResult.step3CustomerProfile?.address || 'N/A'}</td>
                    </tr>
                    <tr>
                      <td className="bg-slate-50 px-3 py-2 font-semibold text-slate-700">Account / Package / Status</td>
                      <td className="px-3 py-2 font-mono text-slate-900">
                        {traceResult.step3CustomerProfile
                          ? `${traceResult.step3CustomerProfile.userId} · ${traceResult.step3CustomerProfile.packageName} (${traceResult.step3CustomerProfile.status})`
                          : 'N/A'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Technical NAT + RADIUS Table */}
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-800">
                  2. Correlated NAT Translation &amp; RADIUS Accounting Logs
                </h3>
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <tbody>
                    <tr className="border-b border-slate-200">
                      <td className="w-48 bg-slate-50 px-3 py-2 font-semibold text-slate-700">Public IP : Source Port</td>
                      <td className="px-3 py-2 font-mono font-bold text-slate-950">
                        {traceResult.step1NatHit?.publicIp}:{traceResult.step1NatHit?.publicPort}
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="bg-slate-50 px-3 py-2 font-semibold text-slate-700">Private IP : Port</td>
                      <td className="px-3 py-2 font-mono font-bold text-slate-950">
                        {traceResult.step1NatHit?.privateIp}:{traceResult.step1NatHit?.privatePort}
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="bg-slate-50 px-3 py-2 font-semibold text-slate-700">Destination IP : Port</td>
                      <td className="px-3 py-2 font-mono text-slate-900">
                        {traceResult.step1NatHit?.destinationIp}:{traceResult.step1NatHit?.destinationPort} ({traceResult.step1NatHit?.protocol})
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="bg-slate-50 px-3 py-2 font-semibold text-slate-700">Exact Log Timestamp</td>
                      <td className="px-3 py-2 font-mono text-slate-900">
                        {traceResult.step1NatHit
                          ? `${formatTimestampForZone(traceResult.step1NatHit.timestampUtc, 'Asia/Dhaka')} / ${formatTimestampForZone(traceResult.step1NatHit.timestampUtc, 'UTC')}`
                          : 'N/A'}
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="bg-slate-50 px-3 py-2 font-semibold text-slate-700">PPPoE User &amp; Router MAC</td>
                      <td className="px-3 py-2 font-mono font-bold text-slate-950">
                        {traceResult.step2RadacctSession?.pppoeUsername} · MAC {traceResult.step2RadacctSession?.callingStationId}
                      </td>
                    </tr>
                    <tr>
                      <td className="bg-slate-50 px-3 py-2 font-semibold text-slate-700">RADIUS Session ID / NAS</td>
                      <td className="px-3 py-2 font-mono text-slate-900">
                        {traceResult.step2RadacctSession?.acctSessionId} · NAS {traceResult.step2RadacctSession?.nasIpAddress} (VLAN {traceResult.step2RadacctSession?.vlanId})
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-300 pt-6 text-[11px]">
                <div>
                  <div className="font-bold text-slate-900">Prepared By: {actorName || 'NOC Compliance Desk'}</div>
                  <div className="text-slate-500">Generated directly from immutable NAT &amp; RADIUS accounting logs.</div>
                </div>
                <div className="text-right">
                  <div className="h-8 border-b border-slate-400 w-48 mb-1" />
                  <div className="font-semibold text-slate-700">Authorized Signatory &amp; Official Seal</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

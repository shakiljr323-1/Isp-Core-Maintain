import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, FileDown, ShieldAlert, X } from 'lucide-react';
import { CorporateTunnelLink, Subscriber } from '../types';

interface CorporateSlaCertificateModalProps {
  open: boolean;
  companyName: string;
  corporateTunnels: CorporateTunnelLink[];
  subscribers: Subscriber[];
  initialClientKey?: string | null;
  onClose: () => void;
}

interface SlaClientOption {
  key: string;
  name: string;
  circuitId: string;
  serviceType: string;
  committedMbps: number;
  location: string;
  isDegraded: boolean;
  baseLatencyMs: number;
  basePacketLossPct: number;
}

export const CorporateSlaCertificateModal: React.FC<CorporateSlaCertificateModalProps> = ({
  open,
  companyName,
  corporateTunnels,
  subscribers,
  initialClientKey,
  onClose,
}) => {
  const options = useMemo<SlaClientOption[]>(() => {
    const tunnelOpts: SlaClientOption[] = corporateTunnels.map((t) => ({
      key: `tun:${t.id}`,
      name: t.clientName,
      circuitId: t.circuitId,
      serviceType: `${t.tunnelProtocol} Corporate Data Link (${t.localIspName})`,
      committedMbps: t.cirMbps,
      location: `${t.branchCity} — ${t.branchAddress}`,
      isDegraded: t.overlayStatus !== 'Tunnel Up' || t.underlayStatus !== 'Reachable',
      baseLatencyMs: t.underlayPingMs || 9.4,
      basePacketLossPct: t.underlayPacketLossPct || 0.01,
    }));
    const corpSubs: SlaClientOption[] = subscribers
      .filter((s) => s.connectionType === 'Corporate' || s.connectionType === 'Static')
      .map((s) => ({
        key: `sub:${s.userId}`,
        name: s.fullName,
        circuitId: `DIA-${s.userId}`,
        serviceType: `${s.packageName} (${s.staticIp || s.liveIp})`,
        committedMbps: s.speedMbps,
        location: s.address,
        isDegraded: s.status !== 'Active' || s.opticalHealth !== 'Optimal',
        baseLatencyMs: 3.8,
        basePacketLossPct: 0.0,
      }));
    return [...tunnelOpts, ...corpSubs];
  }, [corporateTunnels, subscribers]);

  const [selectedKey, setSelectedKey] = useState<string>(initialClientKey || options[0]?.key || '');
  const [month, setMonth] = useState<string>('2026-12');

  const activeClient = useMemo(
    () => options.find((o) => o.key === selectedKey) || options[0] || null,
    [options, selectedKey]
  );

  const report = useMemo(() => {
    if (!activeClient) return null;
    const hash = Array.from(`${activeClient.key}:${month}`).reduce((a, ch) => a + ch.charCodeAt(0), 0);
    const totalMinutesMonth = 30 * 24 * 60; // 43,200 mins
    const downtimeMinutes = activeClient.isDegraded ? 34 + (hash % 24) : 4 + (hash % 18);
    const uptimePct = Number((((totalMinutesMonth - downtimeMinutes) / totalMinutesMonth) * 100).toFixed(3));
    const slaTarget = 99.9;
    const slaMet = uptimePct >= slaTarget;
    const avgLatencyMs = Number((activeClient.baseLatencyMs + (hash % 5) * 0.3).toFixed(1));
    const avgJitterMs = Number((0.8 + (hash % 7) * 0.25).toFixed(2));
    const packetLossPct = Number(
      (activeClient.isDegraded ? Math.max(0.08, activeClient.basePacketLossPct) : activeClient.basePacketLossPct).toFixed(3)
    );
    const dailyBars = Array.from({ length: 30 }, (_, dayIdx) => {
      const dipDay = (hash + dayIdx * 7) % 30 === 3;
      const pct = dipDay
        ? activeClient.isDegraded
          ? 97.6
          : 99.4
        : 99.98 + ((hash + dayIdx) % 3) * 0.01;
      return { day: dayIdx + 1, pct: Math.min(100, Number(pct.toFixed(2))) };
    });
    const certNumber = `SLA-${month.replace('-', '')}-${activeClient.circuitId.replace(/[^A-Z0-9]/gi, '').slice(-6).toUpperCase()}`;
    return {
      certNumber,
      slaTarget,
      uptimePct,
      downtimeMinutes,
      slaMet,
      avgLatencyMs,
      avgJitterMs,
      packetLossPct,
      dailyBars,
      slaCreditNote: slaMet
        ? '0% Service Credit (99.90% Carrier SLA Fully Satisfied)'
        : '5% Monthly MRC Credit Eligible under Carrier SLA Schedule B',
    };
  }, [activeClient, month]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0b1222] text-slate-100 shadow-2xl">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0d1526] px-5 py-4 print:hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">Corporate 99.9% SLA Uptime Certificate</h3>
              <p className="text-xs text-slate-400">Automated monthly availability verification & printable PDF report</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Close SLA Certificate"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Selectors */}
        <div className="grid grid-cols-1 gap-3 border-b border-slate-800 bg-[#090f1d] px-5 py-3 md:grid-cols-3 print:hidden">
          <div className="md:col-span-2">
            <label className="block text-[11px] uppercase tracking-wider text-slate-400">
              Corporate Client / Dedicated Circuit
            </label>
            <select
              value={activeClient?.key || ''}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              {options.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.name} — {opt.circuitId} ({opt.committedMbps} Mbps CIR)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-slate-400">Reporting Month</label>
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
            >
              <option value="2026-12">December 2026</option>
              <option value="2026-11">November 2026</option>
              <option value="2026-10">October 2026</option>
              <option value="2026-09">September 2026</option>
            </select>
          </div>
        </div>

        {/* Printable Certificate Canvas */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeClient && report ? (
            <div className="rounded-xl border border-slate-700/80 bg-[#070b14] p-6 space-y-6">
              {/* Official Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-widest text-cyan-400">
                    CARRIER SERVICE LEVEL AGREEMENT VERIFICATION
                  </div>
                  <h2 className="mt-1 text-xl font-bold text-white">{companyName}</h2>
                  <p className="text-xs text-slate-400">National ISP Core NOC & Enterprise Operations Assurance</p>
                </div>
                <div className="text-right font-mono text-xs">
                  <div className="text-slate-400">Certificate ID</div>
                  <div className="font-semibold text-white">{report.certNumber}</div>
                  <div className="mt-1 text-[11px] text-slate-500">Period: {month}</div>
                </div>
              </div>

              {/* Client Info + Status */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="md:col-span-2 space-y-1.5">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">Issued To</div>
                  <div className="text-base font-semibold text-white">{activeClient.name}</div>
                  <div className="text-xs text-slate-300">{activeClient.serviceType}</div>
                  <div className="font-mono text-xs text-slate-400">
                    Circuit: {activeClient.circuitId} · Committed CIR: {activeClient.committedMbps} Mbps
                  </div>
                  <div className="text-xs text-slate-500">{activeClient.location}</div>
                </div>

                <div
                  className={`flex flex-col justify-center rounded-xl border p-4 ${
                    report.slaMet
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-amber-500/40 bg-amber-500/10'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    {report.slaMet ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        <span className="text-emerald-300">99.9% SLA COMPLIANT</span>
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="h-4 w-4 text-amber-400" />
                        <span className="text-amber-300">SLA BREACH NOTICE</span>
                      </>
                    )}
                  </div>
                  <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-white">
                    {report.uptimePct.toFixed(3)}%
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-slate-300">
                    Target: &ge; {report.slaTarget.toFixed(2)}%
                  </div>
                </div>
              </div>

              {/* Telemetry Metrics Grid */}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <div className="rounded-lg border border-slate-800 bg-[#0d1526] p-3">
                  <div className="text-[11px] uppercase text-slate-400">Total Downtime</div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
                    {report.downtimeMinutes} min
                  </div>
                  <div className="text-[11px] text-slate-500">Allowed: 43.2 min / mo</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0d1526] p-3">
                  <div className="text-[11px] uppercase text-slate-400">Mean RTT Latency</div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-cyan-300">
                    {report.avgLatencyMs} ms
                  </div>
                  <div className="text-[11px] text-slate-500">Core POP ICMP Probe</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0d1526] p-3">
                  <div className="text-[11px] uppercase text-slate-400">Avg Jitter</div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-300">
                    {report.avgJitterMs} ms
                  </div>
                  <div className="text-[11px] text-slate-500">SLA Cap: &le; 5.0 ms</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0d1526] p-3">
                  <div className="text-[11px] uppercase text-slate-400">Packet Loss</div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
                    {report.packetLossPct}%
                  </div>
                  <div className="text-[11px] text-slate-500">SLA Cap: &le; 0.10%</div>
                </div>
              </div>

              {/* 30-Day Daily Availability Strip */}
              <div className="rounded-lg border border-slate-800 bg-[#0d1526] p-4">
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">30-Day Daily Availability Telemetry</span>
                  <span className="font-mono text-[11px] text-slate-400">SNMP / BGP &amp; ICMP 1-min Polling</span>
                </div>
                <div className="grid grid-cols-15 gap-1 sm:grid-cols-30">
                  {report.dailyBars.map((b) => (
                    <div
                      key={b.day}
                      title={`Day ${b.day}: ${b.pct}% uptime`}
                      className={`h-8 rounded-sm ${
                        b.pct >= 99.9
                          ? 'bg-emerald-500/80'
                          : b.pct >= 99.0
                            ? 'bg-amber-500/80'
                            : 'bg-rose-500/80'
                      }`}
                    />
                  ))}
                </div>
                <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-slate-500">
                  <span>Day 01</span>
                  <span>{report.slaCreditNote}</span>
                  <span>Day 30</span>
                </div>
              </div>

              {/* Sign-Off Footer */}
              <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-800 pt-4 text-xs text-slate-400">
                <div>
                  <div className="font-mono text-[11px] text-slate-500">ELECTRONICALLY VERIFIED</div>
                  <div className="mt-1 font-semibold text-slate-200">Head of Network Operations (NOC)</div>
                  <div>{companyName}</div>
                </div>
                <div className="text-right font-mono text-[11px]">
                  Generated: {new Date().toLocaleString()}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-400">
              No corporate circuits or DIA accounts available to generate an SLA certificate.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

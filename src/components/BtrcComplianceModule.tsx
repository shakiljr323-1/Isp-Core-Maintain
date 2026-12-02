import React, { useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ispApi } from '../api/client';
import type { IpdrNatLog, IspProfile, PopStation, Subscriber } from '../types';

interface BtrcComplianceModuleProps {
  token: string;
  ipdrLogs: IpdrNatLog[];
  subscribers: Subscriber[];
  popStations: PopStation[];
  ispProfile?: IspProfile;
  companyName?: string;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

/** Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) and safely quotes RFC4180 CSV fields. */
function escapeCsvCell(value: string | number | null | undefined): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const BtrcComplianceModule: React.FC<BtrcComplianceModuleProps> = ({
  token,
  ipdrLogs,
  subscribers,
  popStations,
  ispProfile,
  companyName,
  onRefresh,
  onToast,
}) => {
  const [publicIp, setPublicIp] = useState('');
  const [port, setPort] = useState('');
  const [fromTime, setFromTime] = useState('');
  const [toTime, setToTime] = useState('');
  const [quickQuery, setQuickQuery] = useState('');
  const [serverResults, setServerResults] = useState<IpdrNatLog[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [loggingSample, setLoggingSample] = useState(false);
  const [showPdfReport, setShowPdfReport] = useState(false);
  const [reportMonth, setReportMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const brandName = companyName || ispProfile?.companyName || 'Alo Communications';

  const filteredLogs = useMemo(() => {
    const source = serverResults ?? ipdrLogs;
    const ipNeedle = publicIp.trim();
    const portNum = Number(port.trim());
    const fromMs = fromTime ? Date.parse(fromTime) : NaN;
    const toMs = toTime ? Date.parse(toTime) : NaN;
    const q = quickQuery.trim().toLowerCase();

    return source.filter((log) => {
      if (ipNeedle && !log.publicIp.includes(ipNeedle)) return false;
      if (port.trim() && Number.isFinite(portNum) && portNum > 0) {
        if (log.publicPort !== portNum && log.privatePort !== portNum && log.destinationPort !== portNum) {
          return false;
        }
      }
      if (!Number.isNaN(fromMs) && Date.parse(log.timestamp) < fromMs) return false;
      if (!Number.isNaN(toMs) && Date.parse(log.timestamp) > toMs) return false;
      if (q) {
        const hay = `${log.pppoeUsername} ${log.userId} ${log.subscriberName} ${log.privateIp} ${log.publicIp} ${log.onuMac} ${log.popName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [serverResults, ipdrLogs, publicIp, port, fromTime, toTime, quickQuery]);

  const btrcStats = useMemo(() => {
    const active = subscribers.filter((s) => s.status === 'Active').length;
    const due = subscribers.filter((s) => s.status === 'Due').length;
    const suspended = subscribers.filter((s) => s.status === 'Suspended').length;
    const corporate = subscribers.filter((s) => s.connectionType === 'Corporate' || s.connectionType === 'Static').length;
    const home = subscribers.length - corporate;
    const totalCommittedMbps = subscribers.reduce((sum, s) => sum + (s.speedMbps || 0), 0);
    const liveDownloadMbps = subscribers.reduce((sum, s) => sum + (s.currentRxMbps || 0), 0);
    const liveUploadMbps = subscribers.reduce((sum, s) => sum + (s.currentTxMbps || 0), 0);
    return {
      total: subscribers.length,
      active,
      due,
      suspended,
      corporate,
      home,
      totalCommittedMbps,
      liveDownloadMbps: Number(liveDownloadMbps.toFixed(1)),
      liveUploadMbps: Number(liveUploadMbps.toFixed(1)),
    };
  }, [subscribers]);

  const handleServerSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setServerResults(null);
      onToast(`Filtered ${filteredLogs.length} IPDR NAT trace record(s) in preview.`);
      return;
    }
    setSearching(true);
    try {
      const res = await ispApi.searchIpdrLogs(token, {
        publicIp: publicIp.trim() || undefined,
        port: port.trim() || undefined,
        from: fromTime || undefined,
        to: toTime || undefined,
        q: quickQuery.trim() || undefined,
      });
      setServerResults(res.logs);
      onToast(`IPDR query returned ${res.total} NAT session match(es).`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'IPDR search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleResetFilters = () => {
    setPublicIp('');
    setPort('');
    setFromTime('');
    setToTime('');
    setQuickQuery('');
    setServerResults(null);
  };

  const handleCaptureLiveNatSession = async () => {
    if (!token) {
      onToast('Sign in as NOC Admin or Head of Ops to append live CGNAT syslog entries.');
      return;
    }
    setLoggingSample(true);
    try {
      const randomSub = subscribers[Math.floor(Math.random() * Math.max(1, subscribers.length))];
      const created = await ispApi.recordIpdrLog(token, {
        userId: randomSub?.userId,
        publicIp: '103.118.40.14',
        protocol: 'TCP',
      });
      setServerResults(null);
      await onRefresh();
      onToast(`Logged CGNAT session ${created.publicIp}:${created.publicPort} -> ${created.pppoeUsername}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to log IPDR session.');
    } finally {
      setLoggingSample(false);
    }
  };

  const handleExportIpdrCsv = () => {
    downloadCsvFile(
      `BTRC-IPDR-NAT-Trace-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Timestamp (UTC)',
        'Public IP',
        'Public Port',
        'Private IP',
        'Private Port',
        'Protocol',
        'Destination IP',
        'Destination Port',
        'PPPoE Username',
        'Subscriber ID',
        'Subscriber Name',
        'CPE/ONU MAC',
        'NAS IP',
        'POP Name',
        'Volume (MB)',
      ],
      filteredLogs.map((l) => [
        l.timestamp,
        l.publicIp,
        l.publicPort,
        l.privateIp,
        l.privatePort,
        l.protocol,
        l.destinationIp,
        l.destinationPort,
        l.pppoeUsername,
        l.userId,
        l.subscriberName,
        l.onuMac,
        l.nasIp,
        l.popName,
        l.bytesTransferredMb,
      ])
    );
    onToast(`Exported ${filteredLogs.length} IPDR NAT trace row(s) to CSV.`);
  };

  const handleExportBtrcMonthlyCsv = () => {
    downloadCsvFile(
      `BTRC-Monthly-Subscriber-Report-${reportMonth}.csv`,
      [
        'Report Month',
        'ISP Operator',
        'User ID',
        'Full Name',
        'Connection Type',
        'Package Name',
        'Committed Speed (Mbps)',
        'PPPoE Username',
        'Assigned IP',
        'ONU MAC Address',
        'Status',
        'Address',
        'Phone',
        'Monthly Fee (BDT)',
      ],
      subscribers.map((s) => [
        reportMonth,
        brandName,
        s.userId,
        s.fullName,
        s.connectionType,
        s.packageName,
        s.speedMbps,
        s.pppoeUsername,
        s.staticIp || s.liveIp,
        s.onuMac,
        s.status,
        s.address,
        s.phone,
        s.monthlyFee,
      ])
    );
    onToast(`Downloaded BTRC Monthly Subscriber & Bandwidth CSV (${reportMonth}).`);
  };

  return (
    <div className="space-y-5">
      {/* Header & 1-Click BTRC Report Exports */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800/80 bg-[#0d1526] p-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <ShieldCheck className="h-4 w-4" />
            <span>BTRC Regulatory Compliance & CGNAT Forensics</span>
          </div>
          <h2 className="mt-1 text-xl font-bold text-slate-100">
            IPDR NAT Log Investigator & BTRC Monthly Reporting
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Trace Public IP + Source Port + Timestamp to the exact PPPoE subscriber, Private CGNAT IP, and ONU MAC address.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="month"
            value={reportMonth}
            onChange={(e) => setReportMonth(e.target.value)}
            aria-label="BTRC Report Month"
            className="rounded-lg border border-slate-700/80 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleExportBtrcMonthlyCsv}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Export BTRC CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPdfReport(true)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>BTRC Monthly PDF</span>
          </button>
        </div>
      </div>

      {/* BTRC Compliance Summary KPIs */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Total Subscribers</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-100">{btrcStats.total}</div>
          <div className="mt-1 text-[11px] text-slate-400">
            <span className="font-mono text-emerald-400">{btrcStats.active}</span> active ·{' '}
            <span className="font-mono text-amber-400">{btrcStats.due}</span> due
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Home vs Corporate</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-300">
            {btrcStats.home} / {btrcStats.corporate}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">PPPoE Broadband / Dedicated</div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Committed Bandwidth</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-100">
            {(btrcStats.totalCommittedMbps / 1000).toFixed(2)} Gbps
          </div>
          <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
            {btrcStats.totalCommittedMbps.toLocaleString()} Mbps total SLA
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Live Aggregated Load</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-300">
            {btrcStats.liveDownloadMbps} Mbps
          </div>
          <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
            Up {btrcStats.liveUploadMbps} Mbps · {popStations.length} POPs
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Indexed IPDR Logs</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-300">
            {ipdrLogs.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">180-day CGNAT retention ready</div>
        </div>
      </div>

      {/* IPDR / NAT Log Forensic Search Form */}
      <form
        onSubmit={handleServerSearch}
        className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              CGNAT IPDR Forensic Lookup (Public IP · Port · Timestamp)
            </h3>
            <p className="text-xs text-slate-400">
              Enter law-enforcement or BTRC query parameters to resolve exact subscriber identity and CPE MAC.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCaptureLiveNatSession}
              disabled={loggingSample}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loggingSample ? 'animate-spin' : ''}`} />
              <span>Ingest Live NAT Log</span>
            </button>
            <button
              type="button"
              onClick={handleExportIpdrCsv}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Trace CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Public NAT IP
            </label>
            <input
              type="text"
              value={publicIp}
              onChange={(e) => setPublicIp(e.target.value)}
              placeholder="e.g. 103.118.40.14"
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Source / Dest Port
            </label>
            <input
              type="number"
              value={port}
              onChange={(e) => setPort(e.target.value)}
              placeholder="e.g. 44218"
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
              From Timestamp
            </label>
            <input
              type="datetime-local"
              value={fromTime}
              onChange={(e) => setFromTime(e.target.value)}
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
              To Timestamp
            </label>
            <input
              type="datetime-local"
              value={toTime}
              onChange={(e) => setToTime(e.target.value)}
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
              PPPoE / User / MAC
            </label>
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="FC-1001 or E0:67:..."
              className="w-full rounded-lg border border-slate-700/80 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-slate-400">
            Showing <span className="font-mono font-semibold text-cyan-300">{filteredLogs.length}</span> matched NAT translation session(s).
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetFilters}
              className="whitespace-nowrap rounded-lg border border-slate-700 bg-transparent px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800"
            >
              Reset Filters
            </button>
            <button
              type="submit"
              disabled={searching}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
            >
              <Search className="h-3.5 w-3.5" />
              <span>{searching ? 'Investigating...' : 'Run IPDR Trace'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Matched IPDR NAT Log Table */}
      <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-[#0d1526]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#070b14]/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Timestamp (UTC)</th>
                <th className="px-4 py-3">Public IP : Port</th>
                <th className="px-4 py-3">Private IP : Port</th>
                <th className="px-4 py-3">Resolved PPPoE Subscriber</th>
                <th className="px-4 py-3">CPE / ONU MAC</th>
                <th className="px-4 py-3">Destination / Proto</th>
                <th className="px-4 py-3 text-right">POP / Volume</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No CGNAT IPDR log records matched your filter parameters.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="transition hover:bg-slate-900/50">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] tabular-nums text-slate-300">
                      {new Date(log.timestamp).toISOString().replace('T', ' ').slice(0, 19)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono tabular-nums text-cyan-300 font-semibold">
                      {log.publicIp}:{log.publicPort}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono tabular-nums text-slate-300">
                      {log.privateIp}:{log.privatePort}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-semibold text-emerald-300">
                        {log.pppoeUsername}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {log.subscriberName} ({log.userId})
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] tabular-nums text-amber-300">
                      {log.onuMac}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] tabular-nums text-slate-300">
                      {log.destinationIp}:{log.destinationPort}{' '}
                      <span className="ml-1 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                        {log.protocol}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="text-[11px] font-medium text-slate-200">{log.popName}</div>
                      <div className="font-mono text-[10px] tabular-nums text-slate-400">
                        {log.bytesTransferredMb} MB · NAS {log.nasIp}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable BTRC Monthly PDF Report Modal */}
      {showPdfReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-700 bg-white text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4 print:hidden">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  BTRC Monthly Subscriber & Bandwidth Compliance Report ({reportMonth})
                </h3>
                <p className="text-xs text-slate-600">
                  Formatted for PDF export via browser print dialog.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPdfReport(false)}
                  className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-200"
                  aria-label="Close report"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6">
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-widest text-slate-500">
                    Bangladesh Telecommunication Regulatory Commission (BTRC) Submission
                  </div>
                  <h1 className="mt-1 text-2xl font-bold text-slate-950">{brandName}</h1>
                  <div className="mt-1 text-xs text-slate-600">
                    Dhaka Head Office, Bangladesh · Hotline: {ispProfile?.hotline || '09612-000111'} · {ispProfile?.supportEmail || 'noc@fibercore.net.bd'}
                  </div>
                </div>
                <div className="text-right font-mono text-xs">
                  <div className="font-bold text-slate-900">REPORT PERIOD: {reportMonth}</div>
                  <div className="text-slate-600">Generated: {new Date().toISOString().slice(0, 10)}</div>
                  <div className="text-slate-600">License Class: Nationwide ISP (NISP)</div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3 text-center">
                <div className="rounded-lg border border-slate-300 p-3">
                  <div className="text-[10px] font-semibold uppercase text-slate-500">Total Subscribers</div>
                  <div className="mt-1 font-mono text-xl font-bold">{btrcStats.total}</div>
                </div>
                <div className="rounded-lg border border-slate-300 p-3">
                  <div className="text-[10px] font-semibold uppercase text-slate-500">Active / Home</div>
                  <div className="mt-1 font-mono text-xl font-bold">{btrcStats.active} / {btrcStats.home}</div>
                </div>
                <div className="rounded-lg border border-slate-300 p-3">
                  <div className="text-[10px] font-semibold uppercase text-slate-500">Corporate Links</div>
                  <div className="mt-1 font-mono text-xl font-bold">{btrcStats.corporate}</div>
                </div>
                <div className="rounded-lg border border-slate-300 p-3">
                  <div className="text-[10px] font-semibold uppercase text-slate-500">Committed Capacity</div>
                  <div className="mt-1 font-mono text-xl font-bold">
                    {(btrcStats.totalCommittedMbps / 1000).toFixed(2)} Gbps
                  </div>
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  Active Subscriber & Bandwidth Register
                </h4>
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead>
                    <tr className="border-y border-slate-400 bg-slate-100">
                      <th className="px-2 py-1.5">User ID</th>
                      <th className="px-2 py-1.5">Subscriber Name</th>
                      <th className="px-2 py-1.5">Type</th>
                      <th className="px-2 py-1.5">Speed</th>
                      <th className="px-2 py-1.5">PPPoE / IP</th>
                      <th className="px-2 py-1.5">ONU MAC</th>
                      <th className="px-2 py-1.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {subscribers.map((s) => (
                      <tr key={s.id}>
                        <td className="px-2 py-1.5 font-mono font-semibold">{s.userId}</td>
                        <td className="px-2 py-1.5">{s.fullName}</td>
                        <td className="px-2 py-1.5">{s.connectionType}</td>
                        <td className="px-2 py-1.5 font-mono">{s.speedMbps} Mbps</td>
                        <td className="px-2 py-1.5 font-mono">{s.pppoeUsername} ({s.staticIp || s.liveIp})</td>
                        <td className="px-2 py-1.5 font-mono">{s.onuMac}</td>
                        <td className="px-2 py-1.5 text-right font-semibold">{s.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-end justify-between border-t border-slate-300 pt-6 text-xs text-slate-600">
                <div>
                  Certified compliant with BTRC IPDR / CGNAT Retention Directive.
                </div>
                <div className="text-right">
                  <div className="mb-6 border-b border-slate-400 w-44 ml-auto" />
                  <div className="font-semibold text-slate-800">Authorized NOC Compliance Officer</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

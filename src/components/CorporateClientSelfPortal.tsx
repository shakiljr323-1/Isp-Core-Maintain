import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Download,
  FileText,
  Languages,
  Lock,
  LogOut,
  Network,
  Printer,
  Send,
  ShieldCheck,
  Ticket,
  X,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  corporateClientApi,
  type CorporateClientAccountView,
  type CorporateClientDemoOption,
  type CorporateClientMrtgPoint,
  type CorporateClientTicketView,
  type CorporateClientVatInvoice,
} from '../api/client';

interface CorporateClientSelfPortalProps {
  onBackHome: () => void;
}

function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-BD')}`;
}

export const CorporateClientSelfPortal: React.FC<CorporateClientSelfPortalProps> = ({
  onBackHome,
}) => {
  // Security: Keep Corporate Client Bearer token strictly in React memory (never localStorage)
  const [token, setToken] = useState<string>('');
  const [demoOptions, setDemoOptions] = useState<CorporateClientDemoOption[]>([]);
  const [circuitId, setCircuitId] = useState('DIA-DHK-001');
  const [accessPin, setAccessPin] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [account, setAccount] = useState<CorporateClientAccountView | null>(null);
  const [mrtg24h, setMrtg24h] = useState<CorporateClientMrtgPoint[]>([]);
  const [tickets, setTickets] = useState<CorporateClientTicketView[]>([]);
  const [ispBrand, setIspBrand] = useState({
    companyName: 'FiberCore Enterprise ISP',
    supportPhone: '+880 1700-009900',
    binNumber: '000918273-0102',
  });

  // Ticket submission form
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] =
    useState<CorporateClientTicketView['category']>('Latency / Packet Loss');
  const [ticketPriority, setTicketPriority] =
    useState<CorporateClientTicketView['priority']>('High');
  const [ticketBusy, setTicketBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [invoiceLang, setInvoiceLang] = useState<'en' | 'bn'>('en');
  const [previewInvoice, setPreviewInvoice] = useState<CorporateClientVatInvoice | null>(null);

  useEffect(() => {
    void corporateClientApi
      .getDemoAccounts()
      .then((res) => setDemoOptions(res.accounts))
      .catch(() => {
        // Non-fatal
      });
  }, []);

  async function loadDashboard(bearer: string) {
    const res = await corporateClientApi.getDashboard(bearer);
    setAccount(res.account);
    setMrtg24h(res.mrtg24h);
    setTickets(res.tickets);
    setIspBrand(res.ispBrand);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    try {
      const res = await corporateClientApi.login(circuitId.trim().toUpperCase(), accessPin.trim());
      setToken(res.token);
      await loadDashboard(res.token);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Corporate sign-in failed.');
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setTicketBusy(true);
    setNotice(null);
    try {
      const res = await corporateClientApi.createTicket(token, {
        subject: ticketSubject,
        category: ticketCategory,
        priority: ticketPriority,
      });
      setTickets(res.tickets);
      setTicketSubject('');
      setNotice(res.message);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to submit corporate SLA ticket.');
    } finally {
      setTicketBusy(false);
    }
  }

  function downloadMushakInvoicePdf(inv: CorporateClientVatInvoice) {
    if (!account) return;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    doc.setFillColor(10, 15, 29);
    doc.rect(0, 0, 595, 92, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text(ispBrand.companyName, 40, 38);
    doc.setFontSize(10);
    doc.setTextColor(251, 191, 36);
    doc.text('TAX INVOICE — MUSHAK 6.3 (CORPORATE DIA / MPLS)', 40, 58);
    doc.setTextColor(203, 213, 225);
    doc.text(`ISP BIN: ${ispBrand.binNumber}  |  NOC Hotline: ${ispBrand.supportPhone}`, 40, 74);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.text(`Bill To: ${account.companyName}`, 40, 122);
    doc.setFontSize(9.5);
    doc.text(`Address: ${account.address}`, 40, 138);
    doc.text(`Client BIN: ${account.binNumber}  |  Circuit ID: ${account.circuitId}`, 40, 154);
    doc.text(
      `Invoice #: ${inv.invoiceNo}  |  Mushak #: ${inv.mushakNo}  |  Issued: ${inv.issuedAt}`,
      40,
      170
    );

    autoTable(doc, {
      startY: 192,
      head: [['Service Description', 'CIR / MIR', 'VLAN / Public IP', 'Base (BDT)', '5% VAT', 'Total (BDT)']],
      body: [
        [
          `${account.serviceType} (${inv.billingMonth})`,
          `${account.committedMbps} / ${account.burstableMbps} Mbps`,
          `VLAN ${account.vlanId} · ${account.publicIpBlock}`,
          inv.baseAmountBdt.toLocaleString('en-BD'),
          inv.vat5PctBdt.toLocaleString('en-BD'),
          inv.totalBdt.toLocaleString('en-BD'),
        ],
      ],
      styles: { fontSize: 9 },
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    });

    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 290;
    doc.setFontSize(10);
    doc.text(
      `SLA Verified Uptime: ${account.currentUptimePct}% (Target ${account.slaTargetPct}%)  |  Status: ${inv.status}`,
      40,
      finalY + 28
    );
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'This is a computer-generated Mushak 6.3 VAT invoice from the Corporate B2B Self-Service Portal.',
      40,
      finalY + 48
    );
    doc.save(`${inv.invoiceNo}_${account.circuitId}.pdf`);
  }

  // LOGIN SCREEN
  if (!token || !account) {
    return (
      <div className="min-h-screen bg-[#060912] text-slate-100 flex flex-col">
        <header className="theme-black-topbar border-b border-slate-800/80 bg-[#080d19] px-4 py-4 sm:px-6">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-white">Corporate / B2B Client Portal</div>
                <div className="font-mono text-[11px] text-slate-400">
                  Dedicated DIA · Dual-Path BGP · MRTG &amp; Mushak 6.3 VAT
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0c111e] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/50 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Home</span>
            </button>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-12 sm:px-6">
          <div className="grid w-full gap-8 lg:grid-cols-12 items-start">
            <div className="lg:col-span-6 space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-cyan-300">Enterprise B2B Self-Service</p>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Live Bandwidth MRTG, SLA Certificates &amp; Mushak 6.3 VAT Invoices
                </h1>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Corporate IT heads and banking/RMG network teams sign in using their Circuit ID and Access PIN to monitor real-time Committed vs Burstable bandwidth, 95th-percentile graphs, dual-path POP uptime, and open priority L2 NOC tickets.
                </p>
              </div>

              {demoOptions.length > 0 && (
                <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Evaluation Demo Circuits (1-Click Fill)
                  </div>
                  <div className="space-y-2">
                    {demoOptions.map((opt) => (
                      <button
                        key={opt.circuitId}
                        type="button"
                        onClick={() => {
                          setCircuitId(opt.circuitId);
                          if (opt.demoPin) setAccessPin(opt.demoPin);
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#070b14] px-3.5 py-2.5 text-left hover:border-cyan-500/50 transition"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{opt.companyName}</div>
                          <div className="font-mono text-[11px] text-slate-400">
                            {opt.circuitId} · {opt.serviceType} · {opt.committedMbps} Mbps CIR
                          </div>
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-cyan-300 shrink-0">
                          Use →
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-6">
              <form
                onSubmit={handleLogin}
                className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 sm:p-7 space-y-5"
              >
                <div className="flex items-center gap-2.5 border-b border-slate-800 pb-4">
                  <Lock className="h-4 w-4 text-cyan-400" />
                  <h2 className="text-base font-bold text-white">Corporate Circuit Sign In</h2>
                </div>

                {loginError && (
                  <div className="rounded-xl border border-rose-500/35 bg-rose-950/40 px-4 py-3 text-xs text-rose-200">
                    {loginError}
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300">
                      Corporate Circuit ID
                    </label>
                    <input
                      type="text"
                      required
                      value={circuitId}
                      onChange={(e) => setCircuitId(e.target.value)}
                      placeholder="DIA-DHK-001"
                      className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#060a14] px-4 py-3 font-mono text-xs uppercase text-white focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300">
                      Corporate Access PIN
                    </label>
                    <input
                      type="password"
                      required
                      value={accessPin}
                      onChange={(e) => setAccessPin(e.target.value)}
                      placeholder="Enter 6-digit PIN"
                      className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#060a14] px-4 py-3 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loginBusy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{loginBusy ? 'Verifying Circuit...' : 'Open Corporate B2B Dashboard'}</span>
                </button>
              </form>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // AUTHENTICATED CORPORATE DASHBOARD
  const maxChartMbps = Math.max(
    account.burstableMbps,
    ...mrtg24h.map((p) => Math.max(p.inboundMbps, p.outboundMbps)),
    100
  );
  const chartW = 720;
  const chartH = 210;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const toX = (idx: number) =>
    padL + (mrtg24h.length > 1 ? (idx / (mrtg24h.length - 1)) * plotW : 0);
  const toY = (mbps: number) => padT + plotH - (mbps / maxChartMbps) * plotH;

  const inboundPath = mrtg24h
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.inboundMbps).toFixed(1)}`)
    .join(' ');
  const outboundPath = mrtg24h
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.outboundMbps).toFixed(1)}`)
    .join(' ');
  const cirY = toY(account.committedMbps);
  const p95Y = toY(account.p95Mbps);

  return (
    <div className="min-h-screen bg-[#060912] text-slate-100 pb-14">
      <header className="theme-black-topbar sticky top-0 z-30 border-b border-slate-800/90 bg-[#080d19]/95 backdrop-blur px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-500/35 bg-cyan-500/10 text-cyan-300">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-white">{account.companyName}</div>
              <div className="font-mono text-[11px] text-cyan-300">
                {account.circuitId} · {account.serviceType} · VLAN {account.vlanId} · {account.publicIpBlock}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBackHome}
              className="rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => {
                setToken('');
                setAccount(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-950/30 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-950/60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 space-y-6">
        {notice && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-200">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{notice}</span>
            </span>
            <button type="button" onClick={() => setNotice(null)} className="text-emerald-300 hover:text-white">
              Dismiss
            </button>
          </div>
        )}

        {/* Top 4-Column SLA & Bandwidth KPI Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Committed / Burstable
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
              {account.committedMbps} / {account.burstableMbps} <span className="text-xs text-slate-400">Mbps</span>
            </div>
            <div className="mt-1 font-mono text-[11px] text-cyan-300">
              95th Percentile: {account.p95Mbps} Mbps
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Verified SLA Uptime
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-400">
              {account.currentUptimePct}%
            </div>
            <div className="mt-1 font-mono text-[11px] text-slate-400">
              Contract SLA Target: {account.slaTargetPct}%
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Core Latency / Loss
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
              {account.avgLatencyMs} ms
            </div>
            <div className="mt-1 font-mono text-[11px] text-emerald-300">
              Packet Loss: {account.packetLossPct}% · {account.asnNumber}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Monthly MRC (Excl. VAT)
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-amber-300">
              {formatBdt(account.monthlyMrcBdt)}
            </div>
            <div className="mt-1 font-mono text-[11px] text-slate-400">
              Client BIN: {account.binNumber}
            </div>
          </div>
        </div>

        {/* Live 24-Hour MRTG Bandwidth Graph + Dual-Path Routing Info */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                  <Activity className="h-4 w-4 text-cyan-400" />
                  <span>24-Hour Live MRTG Throughput Graph</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Inbound vs Outbound Mbps plotted against Committed CIR ({account.committedMbps} Mbps) &amp; 95th Percentile ({account.p95Mbps} Mbps).
                </p>
              </div>
              <div className="flex items-center gap-4 font-mono text-[11px]">
                <span className="text-cyan-300">— Inbound</span>
                <span className="text-emerald-400">— Outbound</span>
                <span className="text-amber-300">--- CIR / P95</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full min-w-[540px] h-56"
                role="img"
                aria-label="24-hour MRTG corporate bandwidth chart"
              >
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const y = padT + plotH - frac * plotH;
                  const val = Math.round(maxChartMbps * frac);
                  return (
                    <g key={frac}>
                      <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="#1e293b" strokeWidth="1" />
                      <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill="#64748b">
                        {val}
                      </text>
                    </g>
                  );
                })}
                {/* CIR reference line */}
                <line
                  x1={padL}
                  y1={cirY}
                  x2={chartW - padR}
                  y2={cirY}
                  stroke="#f59e0b"
                  strokeDasharray="5 4"
                  strokeWidth="1.2"
                />
                {/* 95th percentile line */}
                <line
                  x1={padL}
                  y1={p95Y}
                  x2={chartW - padR}
                  y2={p95Y}
                  stroke="#a855f7"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <path d={inboundPath} fill="none" stroke="#22d3ee" strokeWidth="2.2" />
                <path d={outboundPath} fill="none" stroke="#34d399" strokeWidth="1.8" />
                {mrtg24h.map((pt, i) =>
                  i % 4 === 0 ? (
                    <text
                      key={pt.hourLabel}
                      x={toX(i)}
                      y={chartH - 6}
                      textAnchor="middle"
                      fontSize="9"
                      fill="#64748b"
                    >
                      {pt.hourLabel}
                    </text>
                  ) : null
                )}
              </svg>
            </div>
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <Network className="h-4 w-4 text-emerald-400" />
              <span>Dual-Path Circuit &amp; BGP Topology</span>
            </h2>
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5">
                <div className="text-[11px] text-slate-400">Primary Active Path</div>
                <div className="mt-0.5 font-semibold text-emerald-300">{account.primaryPop}</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5">
                <div className="text-[11px] text-slate-400">Redundant Failover Path</div>
                <div className="mt-0.5 font-semibold text-cyan-300">{account.backupPop}</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5 space-y-1 font-mono text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Public IPv4 Block</span>
                  <span className="text-white">{account.publicIpBlock}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">VLAN Tag</span>
                  <span className="text-white">{account.vlanId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">BGP ASN</span>
                  <span className="text-amber-300">{account.asnNumber}</span>
                </div>
              </div>
              <div className="text-[11px] text-slate-400">
                24/7 Corporate NOC Escalation:{' '}
                <span className="font-mono font-semibold text-white">{ispBrand.supportPhone}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Mushak 6.3 VAT Invoices + Dedicated Priority SLA Ticket Desk */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <FileText className="h-4 w-4 text-amber-400" />
                <span>
                  {invoiceLang === 'bn'
                    ? 'মূসক ৬.৩ কর্পোরেট ভ্যাট চালানপত্র (Mushak 6.3)'
                    : 'Mushak 6.3 Corporate VAT Invoices'}
                </span>
              </h2>
              <button
                type="button"
                onClick={() => setInvoiceLang((prev) => (prev === 'en' ? 'bn' : 'en'))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
              >
                <Languages className="h-3.5 w-3.5" />
                <span>{invoiceLang === 'bn' ? 'Switch to English' : 'বাংলা চালান'}</span>
              </button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#070b14] text-[11px] text-slate-400">
                    <th className="px-4 py-3">
                      {invoiceLang === 'bn' ? 'চালান ও মূসক নং' : 'Invoice / Mushak'}
                    </th>
                    <th className="px-4 py-3 text-right">
                      {invoiceLang === 'bn' ? 'মূল বিল + ৫% ভ্যাট' : 'Base + 5% VAT'}
                    </th>
                    <th className="px-4 py-3">
                      {invoiceLang === 'bn' ? 'অবস্থা' : 'Status'}
                    </th>
                    <th className="px-4 py-3 text-right">
                      {invoiceLang === 'bn' ? 'ডাউনলোড / প্রিন্ট' : 'Invoice'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {account.invoices.map((inv) => (
                    <tr key={inv.invoiceNo} className="hover:bg-slate-900/40">
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-white">{inv.invoiceNo}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {inv.mushakNo} · {inv.billingMonth}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <div className="font-bold text-white">{formatBdt(inv.totalBdt)}</div>
                        <div className="text-[11px] text-slate-400">
                          {formatBdt(inv.baseAmountBdt)} + {formatBdt(inv.vat5PctBdt)}{' '}
                          {invoiceLang === 'bn' ? 'মূসক' : 'VAT'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            inv.status === 'Paid' ? 'text-emerald-400' : 'text-amber-300'
                          }`}
                        >
                          {invoiceLang === 'bn'
                            ? inv.status === 'Paid'
                              ? 'পরিশোধিত (Paid)'
                              : 'বকেয়া (Due)'
                            : inv.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewInvoice(inv)}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20 transition whitespace-nowrap"
                          >
                            <Printer className="h-3 w-3" />
                            <span>{invoiceLang === 'bn' ? 'বাংলা প্রিন্ট' : 'Print BN/EN'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadMushakInvoicePdf(inv)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300 hover:border-cyan-400 transition whitespace-nowrap"
                          >
                            <Download className="h-3 w-3" />
                            <span>PDF</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <Ticket className="h-4 w-4 text-cyan-400" />
              <span>Enterprise L2 NOC Priority Ticket</span>
            </h2>
            <form onSubmit={handleCreateTicket} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={ticketCategory}
                  onChange={(e) =>
                    setTicketCategory(e.target.value as CorporateClientTicketView['category'])
                  }
                  className="rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                >
                  <option value="Latency / Packet Loss">Latency / Packet Loss</option>
                  <option value="BGP / Routing">BGP / Routing</option>
                  <option value="Link Down">Link Down</option>
                  <option value="Bandwidth Upgrade">Bandwidth Upgrade</option>
                  <option value="Billing / VAT">Billing / VAT</option>
                </select>
                <select
                  value={ticketPriority}
                  onChange={(e) =>
                    setTicketPriority(e.target.value as CorporateClientTicketView['priority'])
                  }
                  className="rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                >
                  <option value="Critical">Critical (15m SLA)</option>
                  <option value="High">High (1h SLA)</option>
                  <option value="Normal">Normal</option>
                </select>
              </div>
              <input
                type="text"
                required
                minLength={5}
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                placeholder="Describe routing, latency, BGP, or bandwidth request..."
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3.5 py-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={ticketBusy}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{ticketBusy ? 'Submitting...' : 'Log Priority SLA Ticket'}</span>
              </button>
            </form>

            <div className="space-y-2 border-t border-slate-800 pt-3">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-slate-800 bg-[#070b14] p-3 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="font-bold text-cyan-300">{t.ticketNo}</span>
                    <span className={t.status === 'Resolved' ? 'text-emerald-400' : 'text-amber-300'}>
                      {t.status} · {t.priority}
                    </span>
                  </div>
                  <div className="font-semibold text-white">{t.subject}</div>
                  <div className="text-[11px] text-slate-400">{t.nocNote}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Bilingual বাংলা / English Printable Mushak 6.3 Tax Invoice Modal */}
      {previewInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Bilingual Mushak 6.3 Invoice Preview"
          onClick={() => setPreviewInvoice(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-white text-slate-900 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#0a0f1d] px-6 py-4 text-white print:hidden">
              <div>
                <div className="text-sm font-bold">
                  {invoiceLang === 'bn'
                    ? 'মূসক ৬.৩ কর চালানপত্র (বাংলা ও ইংরেজি)'
                    : 'Bilingual Mushak 6.3 VAT Invoice (BN / EN)'}
                </div>
                <div className="font-mono text-[11px] text-amber-300">
                  {previewInvoice.invoiceNo} · {previewInvoice.mushakNo}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInvoiceLang((p) => (p === 'en' ? 'bn' : 'en'))}
                  className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-slate-800"
                >
                  {invoiceLang === 'bn' ? 'EN Label' : 'বাংলা'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{invoiceLang === 'bn' ? 'প্রিন্ট / PDF' : 'Print / Save PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewInvoice(null)}
                  aria-label="Close invoice preview"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{ispBrand.companyName}</h3>
                  <p className="text-slate-600">
                    মূসক ৬.৩ কর চালানপত্র / Tax Invoice (NBR Mushak 6.3)
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-slate-700">
                    ISP BIN: {ispBrand.binNumber} · Hotline: {ispBrand.supportPhone}
                  </p>
                </div>
                <div className="text-right font-mono text-[11px]">
                  <div className="font-bold text-slate-900">
                    চালান নং / Invoice #: {previewInvoice.invoiceNo}
                  </div>
                  <div>মূসক নং / Mushak #: {previewInvoice.mushakNo}</div>
                  <div>ইস্যু তারিখ / Issued: {previewInvoice.issuedAt}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-xl bg-slate-50 p-4 border border-slate-200">
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    গ্রাহকের নাম / Bill To
                  </div>
                  <div className="mt-0.5 font-bold text-slate-900">{account.companyName}</div>
                  <div className="text-slate-600">{account.address}</div>
                </div>
                <div className="font-mono text-[11px] space-y-1 sm:text-right">
                  <div>গ্রাহক BIN: {account.binNumber}</div>
                  <div>সার্কিট আইডি / Circuit: {account.circuitId}</div>
                  <div>
                    বিলিং মাস / Period: <strong>{previewInvoice.billingMonth}</strong>
                  </div>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-300 text-left">
                <thead>
                  <tr className="bg-slate-900 text-white text-[11px]">
                    <th className="border border-slate-300 px-3 py-2">
                      সেবার বিবরণ / Service Description
                    </th>
                    <th className="border border-slate-300 px-3 py-2">CIR / MIR · VLAN</th>
                    <th className="border border-slate-300 px-3 py-2 text-right">
                      মূল বিল / Base
                    </th>
                    <th className="border border-slate-300 px-3 py-2 text-right">
                      ৫% মূসক / VAT
                    </th>
                    <th className="border border-slate-300 px-3 py-2 text-right">
                      মোট প্রদেয় / Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-300 px-3 py-2.5 font-semibold">
                      {account.serviceType} ({previewInvoice.billingMonth})
                    </td>
                    <td className="border border-slate-300 px-3 py-2.5 font-mono text-[11px]">
                      {account.committedMbps}/{account.burstableMbps} Mbps · VLAN {account.vlanId}
                    </td>
                    <td className="border border-slate-300 px-3 py-2.5 text-right font-mono">
                      {formatBdt(previewInvoice.baseAmountBdt)}
                    </td>
                    <td className="border border-slate-300 px-3 py-2.5 text-right font-mono">
                      {formatBdt(previewInvoice.vat5PctBdt)}
                    </td>
                    <td className="border border-slate-300 px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                      {formatBdt(previewInvoice.totalBdt)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 text-[11px] text-slate-600">
                <span>
                  SLA Uptime: <strong>{account.currentUptimePct}%</strong> (Target{' '}
                  {account.slaTargetPct}%) · অবস্থা:{' '}
                  <strong>
                    {previewInvoice.status === 'Paid' ? 'পরিশোধিত (Paid)' : 'বকেয়া (Due)'}
                  </strong>
                </span>
                <span>নোট: এটি একটি স্বয়ংক্রিয় মূসক ৬.৩ ডিজিটাল কর চালানপত্র।</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
